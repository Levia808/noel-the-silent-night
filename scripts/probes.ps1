param([string]$Tag='live',[int]$Rounds=3,[switch]$Health)
$ErrorActionPreference='Stop'
$api='https://api.globalping.io/v1/measurements'
$spots=@(
  @{country='CN';asn=4134;city='Hangzhou';limit=1},@{country='CN';asn=4134;city='Dongguan';limit=1},
  @{country='CN';asn=4808;limit=1},@{country='CN';asn=4837;limit=1},
  @{country='CN';asn=9808;city='Guangzhou';limit=1},@{country='CN';asn=24445;limit=1},
  @{country='JP';limit=1},@{country='US';limit=1},@{country='DE';limit=1}
)
$records=@()
foreach($round in 1..$Rounds){
  $jobs=@()
  $first=if($Health){'noel-atelier.noel-the-silent-night.workers.dev'}else{'merrychristmas.cc.cd'}
  $path=if($Health){'/api/v1/health'}else{'/'}
  foreach($target in $first,'noel-silent-night.pages.dev'){
    $payload=@{type='http';target=$target;locations=$spots;measurementOptions=@{protocol='HTTPS';request=@{method='GET';path=$path}}}|ConvertTo-Json -Depth 6 -Compress
    $jobs+=Invoke-RestMethod $api -Method Post -ContentType 'application/json' -Body $payload -TimeoutSec 15
  }
  Start-Sleep -Seconds 18
  foreach($job in $jobs){
    $m=Invoke-RestMethod "$api/$($job.id)" -TimeoutSec 15
    foreach($row in $m.results){
      $p=$row.probe;$r=$row.result
      $records+=[pscustomobject]@{round=$round;target=$m.target;country=$p.country;city=$p.city;asn=$p.asn;status=$r.status;http=$r.statusCode;totalMs=$r.timings.total;dnsMs=$r.timings.dns;tcpMs=$r.timings.tcp;tlsMs=$r.timings.tls;firstByteMs=$r.timings.firstByte}
    }
  }
  $records | Export-Csv -Encoding utf8 "artifacts/performance/$Tag-network.csv"
  $records | Group-Object target,status | Select-Object Name,Count
}
