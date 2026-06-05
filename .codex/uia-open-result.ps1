Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$handle = [IntPtr]226627208
$root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
if ($null -eq $root) { throw 'project picker root not found' }
$buttons = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)))
Write-Output ('button-count=' + $buttons.Count)
for ($i = 0; $i -lt $buttons.Count; $i++) {
  $el = $buttons.Item($i)
  $rect = $el.Current.BoundingRectangle
  Write-Output ("idx=$i name=$($el.Current.Name) off=$($el.Current.IsOffscreen) rect=$([int]$rect.Left),$([int]$rect.Top),$([int]$rect.Width),$([int]$rect.Height)")
}
$target = $null
for ($i = 0; $i -lt $buttons.Count; $i++) {
  $el = $buttons.Item($i)
  if ($el.Current.Name -eq '打开结果' -and -not $el.Current.IsOffscreen) { $target = $el; break }
}
if ($null -eq $target) { throw '打开结果 button not found' }
$invoke = $target.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
$invoke.Invoke()
Write-Output 'invoked-open-result'
