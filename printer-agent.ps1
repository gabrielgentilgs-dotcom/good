param(
    [int]$Port = 9101
)

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")

function SendJsonResponse {
    param(
        [System.Net.HttpListenerContext]$Context,
        [int]$StatusCode,
        [object]$Body
    )

    $json = $Body | ConvertTo-Json -Compress -Depth 5
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $Context.Response.StatusCode = $StatusCode
    $Context.Response.ContentType = "application/json"
    $Context.Response.ContentLength64 = $bytes.Length
    $Context.Response.Headers.Add("Access-Control-Allow-Origin", "*")
    $Context.Response.Headers.Add("Access-Control-Allow-Headers", "Content-Type")
    $Context.Response.Headers.Add("Access-Control-Allow-Methods", "POST, OPTIONS, GET")
    $Context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $Context.Response.OutputStream.Close()
}

function SendToPrinter {
    param(
        [string]$Ip,
        [int]$PrinterPort,
        [string]$Text
    )

    if ($Ip -notmatch '^(?:\d{1,3}\.){3}\d{1,3}$') {
        throw "Endereco IP invalido."
    }

    $octets = $Ip.Split(".")
    foreach ($octet in $octets) {
        if ([int]$octet -lt 0 -or [int]$octet -gt 255) {
            throw "Endereco IP invalido."
        }
    }

    if ($PrinterPort -lt 1 -or $PrinterPort -gt 65535) {
        throw "Porta de impressora invalida."
    }

    $tcp = New-Object System.Net.Sockets.TcpClient
    try {
        $tcp.Connect($Ip, $PrinterPort)
        $stream = $tcp.GetStream()
        $encoding = [System.Text.Encoding]::ASCII
        $header = [byte[]](27, 64, 27, 97, 1)
        $feed = [byte[]](10, 10, 10, 29, 86, 65, 0)
        $content = $encoding.GetBytes(($Text + "`r`n"))
        $stream.Write($header, 0, $header.Length)
        $stream.Write($content, 0, $content.Length)
        $stream.Write($feed, 0, $feed.Length)
        $stream.Flush()
    } finally {
        if ($tcp.Connected) {
            $tcp.Close()
        }
    }
}

try {
    $listener.Start()
} catch {
    Write-Host "Nao foi possivel iniciar o agente na porta $Port."
    exit 1
}

Write-Host "Agente de impressao local ativo em http://127.0.0.1:$Port"
Write-Host "Nao feche esta janela enquanto estiver imprimindo."

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request

        if ($request.HttpMethod -eq "OPTIONS") {
            $context.Response.StatusCode = 204
            $context.Response.Headers.Add("Access-Control-Allow-Origin", "*")
            $context.Response.Headers.Add("Access-Control-Allow-Headers", "Content-Type")
            $context.Response.Headers.Add("Access-Control-Allow-Methods", "POST, OPTIONS, GET")
            $context.Response.OutputStream.Close()
            continue
        }

        if ($request.HttpMethod -eq "GET" -and $request.Url.AbsolutePath -eq "/status") {
            SendJsonResponse -Context $context -StatusCode 200 -Body @{ ok = $true; service = "printer-agent" }
            continue
        }

        if ($request.HttpMethod -ne "POST" -or $request.Url.AbsolutePath -ne "/print") {
            SendJsonResponse -Context $context -StatusCode 404 -Body @{ ok = $false; message = "Endpoint nao encontrado." }
            continue
        }

        try {
            $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
            $json = $reader.ReadToEnd()
            $reader.Close()
            $payload = $json | ConvertFrom-Json
            $ip = [string]$payload.ip
            $printerPort = [int]$payload.port
            $text = [string]$payload.text
            if ([string]::IsNullOrWhiteSpace($ip) -or [string]::IsNullOrWhiteSpace($text)) {
                throw "IP e texto de impressao sao obrigatorios."
            }
            SendToPrinter -Ip $ip -PrinterPort $printerPort -Text $text
            SendJsonResponse -Context $context -StatusCode 200 -Body @{ ok = $true; message = "Impresso." }
        } catch {
            SendJsonResponse -Context $context -StatusCode 400 -Body @{ ok = $false; message = $_.Exception.Message }
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
