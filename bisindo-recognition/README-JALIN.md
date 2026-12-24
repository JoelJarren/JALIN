# JALIN sign-to-text

The translator sends camera frames to the PHP proxy only while the camera is on.
The proxy forwards them to the loopback Python service for in-memory inference.
The current model recognizes static A–Z fingerspelling, with confidence filtering
and a short stability check. It does not translate full BISINDO sentences or
validate movement-dependent signs.

## Start on Windows

From the JALIN project directory, with Python 3.11 available

```powershell
python -m venv bisindo-recognition/.venv
& .\bisindo-recognition\.venv\Scripts\python.exe -m pip install -r bisindo-recognition/requirements.txt
& .\bisindo-recognition\start.ps1
```

On Windows, the PHP proxy now starts the service on demand if the local
virtual environment exists and Apache can run PowerShell. The first request
may take several seconds. The command above remains available for manual startup.
Apache must have the PHP curl extension enabled. The service reads
the same APP_SECRET as PHP from api/.env or the environment and listens only on
127.0.0.1:8765. Do not expose that port publicly. Apache must be able to reach it.
The included model files are trusted Python pickle artifacts. Load only models
from a trusted source.

Allow camera access in the browser on localhost or HTTPS. Hold a letter briefly,
then change the sign or lower your hands before repeating the same letter.
Use Space and Backspace to edit the result. Camera frames are not saved by this
integration.
