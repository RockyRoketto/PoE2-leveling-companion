' Starts the helper without a console window. Double-click this file or a shortcut to it.
Dim sh, fso, dir, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
If sh.Run("cmd /c where python >nul 2>nul", 0, True) = 0 Then
  cmd = "python"
ElseIf sh.Run("cmd /c where py >nul 2>nul", 0, True) = 0 Then
  cmd = "py"
Else
  MsgBox "Python 3 not found. Install it from python.org and start again.", 16, "PoE2 Assistant"
  WScript.Quit 1
End If
sh.Run "cmd /c " & cmd & " helper\main.py", 0, False
