"""Train BISINDO gesture classifier."""
import numpy as np
import pandas as pd
import os
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from bisindo_features import FEATURE_DIM

DATASET_PATH = 'data/dataset.csv'
MODEL_DIR = 'model'
MODEL_PATH = os.path.join(MODEL_DIR, 'bisindo.pkl')
SCALER_PATH = os.path.join(MODEL_DIR, 'scaler.pkl')

def augment_data(X, y, noise_std=0.01, rot_max_deg=5):
    """Light augmentation: Gaussian noise + small rotation in landmark space."""
    n_samples = len(X)
    n_aug = n_samples // 2
    idx = np.random.choice(n_samples, n_aug, replace=False)
    X_aug = X[idx].copy()
    y_aug = y[idx].copy()

    # Gaussian noise
    X_aug += np.random.normal(0, noise_std, X_aug.shape)

    # Small rotation (approximate in normalized landmark space)
    # Rotate around wrist (first 3 coords of each hand are 0 after normalization)
    # Just add small correlated noise to simulate rotation
    for i in range(n_aug):
        angle = np.random.uniform(-rot_max_deg, rot_max_deg) * np.pi / 180
        c, s = np.cos(angle), np.sin(angle)
        rot = np.array([[c, -s], [s, c]])
        # Apply to x,y of each landmark (skip z)
        for hand in range(2):
            base = hand * 63
            for lm in range(21):
                xi, yi = base + lm*3, base + lm*3 + 1
                xy = X_aug[i, [xi, yi]]
                X_aug[i, [xi, yi]] = rot @ xy

    return np.vstack([X, X_aug]), np.hstack([y, y_aug])

def main():
    if not os.path.exists(DATASET_PATH):
        print(f"Dataset not found: {DATASET_PATH}")
        print("Run collect_data.py first to gather samples.")
        return

    print("Loading dataset...")
    df = pd.read_csv(DATASET_PATH, header=None)
    df.columns = ['label'] + [f'f{i}' for i in range(FEATURE_DIM)]
    print(f"Samples: {len(df)}, Features: {df.shape[1]-1}")
    print(f"Classes: {sorted(df['label'].unique())}")
    print(f"Class distribution:\n{df['label'].value_counts().sort_index()}")

    X = df.drop('label', axis=1).values.astype(np.float32)
    y = df['label'].values

    # Augment
    print("Augmenting data...")
    X, y = augment_data(X, y)
    print(f"After augmentation: {len(X)} samples")

    # Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    # Scale
    scaler = StandardScaler()
    X_train = scaler.fit_transform(X_train)
    X_test = scaler.transform(X_test)

    # Train RandomForest (fast, works well for this)
    print("Training RandomForest...")
    clf = RandomForestClassifier(
        n_estimators=300,
        max_depth=25,
        min_samples_split=3,
        min_samples_leaf=1,
        n_jobs=-1,
        random_state=42
    )
    clf.fit(X_train, y_train)

    # Evaluate
    y_pred = clf.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"\nTest Accuracy: {acc:.4f}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, zero_division=0))

    # Confusion matrix summary
    cm = confusion_matrix(y_test, y_pred, labels=sorted(np.unique(y)))
    print("\nConfusion Matrix (row=true, col=pred):")
    labels = sorted(np.unique(y))
    print("     " + " ".join(f"{l:>3}" for l in labels))
    for i, row in enumerate(cm):
        print(f"{labels[i]:>3} " + " ".join(f"{v:>3}" for v in row))

    # Save
    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump({'model': clf, 'labels': labels}, MODEL_PATH)
    joblib.dump(scaler, SCALER_PATH)
    print(f"\nModel saved to: {MODEL_PATH}")
    print(f"Scaler saved to: {SCALER_PATH}")

if __name__ == '__main__':
    main()