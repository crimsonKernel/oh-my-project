$ErrorActionPreference = "Stop"
$env:OMX_TEAM_WORKER_LAUNCH_ARGS = '--dangerously-bypass-approvals-and-sandbox --model gpt-5.4 -c model_reasoning_effort="low"'
Set-Location 'C:\Users\xueyihan\Desktop\oh-my-product'
omx team 1:executor "Detached tmux smoke: create .omx/smoke/detached-team-smoke.txt containing OK and complete the task."
Start-Sleep -Seconds 300
