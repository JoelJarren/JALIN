"""Loopback-only, authenticated inference service for the JALIN PHP proxy."""
import hashlib
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import cv2
import joblib
import mediapipe as mp
import numpy as np
from bisindo_features import create_landmarker, extract_features_from_result, vision

ROOT = Path(__file__).resolve().parent
MAX_FRAME = 300_000


def app_secret():
    value = os.environ.get('APP_SECRET')
    if not value:
        for line in (ROOT.parent / 'api' / '.env').read_text(encoding='utf-8-sig').splitlines():
            if line.strip().startswith('APP_SECRET='):
                value = line.split('=', 1)[1].strip().strip('"\'')
                break
    if not value or len(value) < 32:
        raise RuntimeError('Set a valid APP_SECRET in api/.env.')
    return value


TOKEN = hmac.new(app_secret().encode(), b'jalin-bisindo-recognition', hashlib.sha256).hexdigest()
model_data = joblib.load(ROOT / 'model' / 'bisindo.pkl')
classifier, labels = model_data['model'], model_data['labels']
scaler = joblib.load(ROOT / 'model' / 'scaler.pkl')
landmarker = create_landmarker(vision.RunningMode.IMAGE)


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != '/recognize' or not hmac.compare_digest(self.headers.get('X-Jalin-Token', ''), TOKEN):
            self.reply(403, {'error': 'Forbidden'})
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= MAX_FRAME or self.headers.get('Content-Type') != 'image/jpeg':
                self.reply(400, {'error': 'Invalid frame'})
                return
            raw = self.rfile.read(size)
            frame = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
            if frame is None or frame.shape[0] > 720 or frame.shape[1] > 1280:
                self.reply(400, {'error': 'Invalid frame'})
                return
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
            features = extract_features_from_result(result, frame.shape)
            if not np.any(features):
                self.reply(200, {'letter': None, 'confidence': 0})
                return
            probabilities = classifier.predict_proba(scaler.transform(features.reshape(1, -1)))[0]
            index = int(np.argmax(probabilities))
            confidence = float(probabilities[index])
            letter = str(labels[index])
            self.reply(200, {'letter': letter if confidence >= 0.55 and letter in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' and len(letter) == 1 else None,
                             'confidence': round(confidence, 3)})
        except Exception:
            self.reply(500, {'error': 'Recognition failed'})

    def log_message(self, *_):
        pass


if __name__ == '__main__':
    print('JALIN BISINDO recognition listening on 127.0.0.1:8765', flush=True)
    HTTPServer(('127.0.0.1', 8765), Handler).serve_forever()
