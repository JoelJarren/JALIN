"""Shared feature extraction for BISINDO gesture recognition (MediaPipe Tasks API)."""
import numpy as np
from pathlib import Path
import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

# Initialize HandLandmarker
model_path = str(Path(__file__).with_name('hand_landmarker.task'))
landmarker = None

def create_landmarker(mode):
    return vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=model_path),
        running_mode=mode, num_hands=2, min_hand_detection_confidence=0.7,
        min_hand_presence_confidence=0.5, min_tracking_confidence=0.5))

DYNAMIC_LETTERS = {'J', 'Z', 'R'}
BUFFER_SIZE = 18
FEATURE_DIM = 129  # 2 * 63 + 3

def normalize_hand(landmarks):
    """Normalize 21 landmarks: wrist-relative, scale-invariant."""
    pts = np.array([[lm.x, lm.y, lm.z] for lm in landmarks], dtype=np.float32)
    wrist = pts[0].copy()
    pts -= wrist
    scale = np.linalg.norm(pts[9]) + 1e-6
    pts /= scale
    return pts.flatten()  # 63

def extract_features_from_result(result, image_shape):
    """Extract 129-dim feature vector from HandLandmarkerResult."""
    h, w = image_shape[:2]
    features = np.zeros(FEATURE_DIM, dtype=np.float32)

    if not result.hand_landmarks:
        return features

    # Get hands with wrist x-position for consistent ordering
    hand_data = []
    for hand_lms in result.hand_landmarks:
        wrist_x = hand_lms[0].x * w
        hand_data.append((wrist_x, hand_lms))

    # Sort by x-position (left-to-right in mirrored display)
    hand_data.sort(key=lambda x: x[0])

    # Extract normalized landmarks for up to 2 hands
    for idx, (_, hand_lms) in enumerate(hand_data[:2]):
        start = idx * 63
        features[start:start+63] = normalize_hand(hand_lms)

    # Relative wrist position (hand2 - hand1) if both hands present
    if len(hand_data) == 2:
        wrist1 = np.array([hand_data[0][1][0].x,
                           hand_data[0][1][0].y,
                           hand_data[0][1][0].z])
        wrist2 = np.array([hand_data[1][1][0].x,
                           hand_data[1][1][0].y,
                           hand_data[1][1][0].z])
        features[126:129] = (wrist2 - wrist1) * max(w, h)

    return features

def process_frame(frame, timestamp_ms):
    """Process frame and return features + HandLandmarkerResult."""
    global landmarker
    if landmarker is None:
        landmarker = create_landmarker(vision.RunningMode.VIDEO)
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    result = landmarker.detect_for_video(mp_image, timestamp_ms)
    features = extract_features_from_result(result, frame.shape)
    return features, result

def draw_landmarks(frame, result):
    """Draw landmarks on frame."""
    if not result.hand_landmarks:
        return frame
    annotated = frame.copy()
    for hand_lms in result.hand_landmarks:
        # Draw connections
        connections = [
            (0,1),(1,2),(2,3),(3,4),       # thumb
            (0,5),(5,6),(6,7),(7,8),       # index
            (5,9),(9,10),(10,11),(11,12),  # middle
            (9,13),(13,14),(14,15),(15,16),# ring
            (13,17),(17,18),(18,19),(19,20),# pinky
            (0,17)                          # palm
        ]
        h, w = frame.shape[:2]
        for start_idx, end_idx in connections:
            p1 = hand_lms[start_idx]
            p2 = hand_lms[end_idx]
            x1, y1 = int(p1.x * w), int(p1.y * h)
            x2, y2 = int(p2.x * w), int(p2.y * h)
            cv2.line(annotated, (x1, y1), (x2, y2), (0, 255, 0), 2)
        for lm in hand_lms:
            x, y = int(lm.x * w), int(lm.y * h)
            cv2.circle(annotated, (x, y), 4, (0, 0, 255), -1)
    return annotated

class FrameBuffer:
    """Buffer for dynamic letter temporal features."""
    def __init__(self, maxlen=BUFFER_SIZE):
        self.maxlen = maxlen
        self.buffer = []

    def add(self, features):
        self.buffer.append(features)
        if len(self.buffer) > self.maxlen:
            self.buffer.pop(0)

    def get_temporal_features(self, n_frames=5):
        if len(self.buffer) < n_frames:
            return None
        indices = np.linspace(0, len(self.buffer)-1, n_frames, dtype=int)
        sampled = np.array([self.buffer[i] for i in indices])
        return sampled.flatten()

    def clear(self):
        self.buffer.clear()

    def __len__(self):
        return len(self.buffer)
