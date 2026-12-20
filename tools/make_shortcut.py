"""Create a desktop shortcut (with the program icon) that starts start.vbs.
Run: python tools/make_shortcut.py
"""
import os
import subprocess

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ps = r'''
$s = (New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'PoE2 Assistant.lnk'))
$s.TargetPath = "$env:WINDIR\System32\wscript.exe"
$s.Arguments = '"%s"'
$s.WorkingDirectory = '%s'
$s.IconLocation = '%s'
$s.Save()
''' % (os.path.join(root, "start.vbs"), root, os.path.join(root, "assets", "icon.ico"))
subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)
print("Shortcut created on the Desktop")
