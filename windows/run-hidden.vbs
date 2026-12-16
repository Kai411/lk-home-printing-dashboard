' Starts the dashboard with no window. Does nothing if it is already running.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
Set procs = wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE CommandLine LIKE '%server-loop.bat%'")
If procs.Count = 0 Then
  sh.Run """" & here & "\server-loop.bat""", 0, False
End If
