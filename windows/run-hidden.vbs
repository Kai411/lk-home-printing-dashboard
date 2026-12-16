' Starts the dashboard with no window. Does nothing if it is already running on port 3000.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
Set ex = sh.Exec("cmd /c netstat -ano | findstr /r /c:"":3000 .*LISTENING""")
If Len(Trim(ex.StdOut.ReadAll())) = 0 Then
  sh.Run """" & here & "\server-loop.bat""", 0, False
End If
