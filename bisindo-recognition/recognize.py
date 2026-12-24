"""Real-time BISINDO gesture recognition from webcam."""
import cv2
import numpy as np
import joblib
import os
import time
from collections import deque, Counter
from bisindo_features import (
    process_frame, draw_landmarks, FrameBuffer,
    FEATURE_DIM, BUFFER_SIZE
)

MODEL_DIR = 'model'
MODEL_PATH = os.path.join(MODEL_DIR, 'bisindo.pkl')
SCALER_PATH = os.path.join(MODEL_DIR, 'scaler.pkl')

VOTING_WINDOW = 7
CONFIDENCE_THRESHOLD = 0.55

def load_model():
    if not os.path.exists(MODEL_PATH) or not os.path.exists(SCALER_PATH):
        print("Model/scaler not found. Run train.py first.")
        return None, None, None
    data = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)
    return data['model'], data['labels'], scaler

def main():
    model, labels, scaler = load_model()
    if model is None:
        return

    cap = cv2.VideoCapture(0)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

    frame_buffer = FrameBuffer(BUFFER_SIZE)
    pred_buffer = deque(maxlen=VOTING_WINDOW)
    word_buffer = []
    last_stable = None
    stable_count = 0
    STABLE_THRESHOLD = 5
    frame_count = 0

    print("=== BISINDO Real-time Recognition ===")
    print("Keys: q = quit | c = clear word | r = reset")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame_count += 1
        timestamp_ms = int(frame_count * 33)

        frame = cv2.flip(frame, 1)

        # Extract features
        features, result = process_frame(frame, timestamp_ms)
        display = draw_landmarks(frame, result)
        frame_buffer.add(features)

        # Prepare features for prediction (model trained on 129 static features)
        pred_features = None
        if np.any(features != 0):
            pred_features = scaler.transform(features.reshape(1, -1))

        pred_letter = '?'
        confidence = 0.0

        if pred_features is not None:
            proba = model.predict_proba(pred_features)[0]
            idx = np.argmax(proba)
            confidence = proba[idx]
            pred_letter = labels[idx] if confidence >= CONFIDENCE_THRESHOLD else '?'

        # Voting smoothing
        pred_buffer.append(pred_letter)
        if len(pred_buffer) == VOTING_WINDOW:
            votes = Counter(pred_buffer)
            smooth_letter, vote_count = votes.most_common(1)[0]
            smooth_conf = vote_count / VOTING_WINDOW
        else:
            smooth_letter, smooth_conf = pred_letter, confidence

        # Stability detection for word building
        if smooth_letter != '?':
            if smooth_letter == last_stable:
                stable_count += 1
            else:
                last_stable = smooth_letter
                stable_count = 1

            if stable_count == STABLE_THRESHOLD:
                if not word_buffer or word_buffer[-1] != smooth_letter:
                    word_buffer.append(smooth_letter)
                    print(f"Word: {''.join(word_buffer)}")
        else:
            last_stable = None
            stable_count = 0

        # UI
        y = 40
        cv2.putText(display, f"Prediction: {smooth_letter} ({smooth_conf:.2f})", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 0) if smooth_letter != '?' else (0, 0, 255), 2)
        y += 40
        cv2.putText(display, f"Raw: {pred_letter} ({confidence:.2f})", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (200, 200, 200), 1)
        y += 35
        cv2.putText(display, f"Buffer: {len(frame_buffer)}/{BUFFER_SIZE}", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (180, 180, 180), 1)

        word_text = ''.join(word_buffer) if word_buffer else '(empty)'
        cv2.putText(display, f"Word: {word_text}", (10, display.shape[0] - 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 0), 2)

        cv2.imshow('BISINDO Recognition', display)

        key = cv2.waitKey(1) & 0xFF
        if key == 27:  # ESC
            break
        elif key == ord('c'):
            word_buffer.clear()
            last_stable = None
            stable_count = 0
            print("Word cleared")
        elif key == ord('r'):
            frame_buffer.clear()
            pred_buffer.clear()
            word_buffer.clear()
            last_stable = None
            stable_count = 0
            print("Reset")

    cap.release()
    cv2.destroyAllWindows()
    print(f"Final word: {''.join(word_buffer)}")

if __name__ == '__main__':
    main()