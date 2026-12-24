"""Collect BISINDO gesture training data from webcam."""
import cv2
import numpy as np
import os
import csv
import time
from collections import Counter
from bisindo_features import process_frame, draw_landmarks, FEATURE_DIM

DATA_DIR = 'data'
DATASET_PATH = os.path.join(DATA_DIR, 'dataset.csv')
AUTO_CAPTURE_INTERVAL = 0.1  # ~10 fps

def ensure_dataset():
    if not os.path.exists(DATASET_PATH):
        with open(DATASET_PATH, 'w', newline='') as f:
            writer = csv.writer(f)
            header = ['label'] + [f'f{i}' for i in range(FEATURE_DIM)]
            writer.writerow(header)

def count_samples():
    if not os.path.exists(DATASET_PATH):
        return Counter()
    counts = Counter()
    with open(DATASET_PATH, 'r') as f:
        reader = csv.reader(f)
        next(reader, None)
        for row in reader:
            if row:
                counts[row[0]] += 1
    return counts

def main():
    ensure_dataset()
    cap = cv2.VideoCapture(0)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

    auto_capture = False
    last_capture_time = 0
    current_label = None
    frame_count = 0

    print("=== BISINDO Data Collection ===")
    print("Keys: A-Z = set label | SPACE = toggle auto-capture | q = quit")
    print(f"Data saved to: {DATASET_PATH}")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame_count += 1
        timestamp_ms = int(frame_count * 33)  # ~30fps timestamp

        # Mirror for display
        frame = cv2.flip(frame, 1)

        # Extract features + landmarks
        features, result = process_frame(frame, timestamp_ms)
        display = draw_landmarks(frame, result)

        # UI: sample counters
        counts = count_samples()
        y = 30
        cv2.putText(display, f"Auto-capture: {'ON' if auto_capture else 'OFF'}", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0) if auto_capture else (0, 0, 255), 2)
        y += 30
        cv2.putText(display, f"Current label: {current_label or 'None'}", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 0), 2)
        y += 30
        cv2.putText(display, "Samples per letter:", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)
        for letter in sorted(counts.keys()):
            y += 25
            cv2.putText(display, f"  {letter}: {counts[letter]}", (10, y),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (180, 180, 180), 1)

        cv2.imshow('BISINDO Data Collection', display)

        # Auto-capture logic
        if auto_capture and current_label:
            now = time.time()
            if now - last_capture_time >= AUTO_CAPTURE_INTERVAL:
                if np.any(features != 0):
                    with open(DATASET_PATH, 'a', newline='') as f:
                        writer = csv.writer(f)
                        writer.writerow([current_label] + features.tolist())
                    last_capture_time = now

        key = cv2.waitKey(1) & 0xFF
        if key == 27:  # ESC
            break
        elif key == ord(' '):
            auto_capture = not auto_capture
            if auto_capture:
                last_capture_time = time.time()
            print(f"Auto-capture: {'ON' if auto_capture else 'OFF'}")
        elif 65 <= key <= 90:  # A-Z
            current_label = chr(key)
            print(f"Label set to: {current_label}")
        elif 97 <= key <= 122:  # a-z
            current_label = chr(key - 32)
            print(f"Label set to: {current_label}")

    cap.release()
    cv2.destroyAllWindows()
    print(f"Done. Final counts: {dict(count_samples())}")

if __name__ == '__main__':
    main()