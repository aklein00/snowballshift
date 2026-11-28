"""Render the temporary Christmas score and effects. Requires NumPy and FFmpeg."""

import subprocess
from pathlib import Path

import numpy as np


OUTPUT = Path(__file__).resolve().parents[1] / "dist" / "audio"
OUTPUT.mkdir(exist_ok=True)
RATE = 32000
rng = np.random.default_rng(127)


def save(name, samples):
    command = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
        "-codec:a", "libmp3lame", "-b:a", "96k", str(OUTPUT / f"{name}.mp3"),
    ]
    pcm = np.asarray(np.clip(samples, -1, 1), dtype="<f4")
    subprocess.run(command, input=pcm.tobytes(), check=True)


def tone(note, length, voice):
    time = np.arange(round(RATE * length)) / RATE
    phase = 2 * np.pi * 440 * 2 ** ((note - 69) / 12) * time
    if voice == "bell":
        partials = np.sin(phase) + 0.25 * np.sin(2 * phase) + 0.15 * np.sin(4.02 * phase)
        return partials * np.exp(-time * 4.8) * (1 - np.exp(-time * 130))
    if voice == "pluck":
        partials = 0.7 * np.sin(phase) + 0.24 * np.sin(2 * phase) + 0.1 * np.sin(3 * phase)
        return partials * np.exp(-time * 8) * (1 - np.exp(-time * 90))
    return (0.75 * np.sin(phase) + 0.15 * np.sin(2 * phase)) * np.sin(np.pi * time / length) ** 0.8


beat = 0.48
song = np.zeros(round(32 * beat * RATE))


def mix(position, samples, gain):
    # Wrap the bell decay around the loop boundary.
    start = round(position * RATE)
    indices = np.arange(start, start + len(samples)) % len(song)
    np.add.at(song, indices, samples * gain)


chords = [(55, 59, 62), (52, 55, 59), (48, 52, 55), (50, 54, 57)] * 2
melody = [
    [74, 71, 67, 69], [71, 67, 64], [67, 72, 76, 74], [69, 66, 69],
    [74, 78, 79, 74], [76, 71, 67], [72, 76, 74, 71], [69, 66, 62],
]
for bar, chord in enumerate(chords):
    start = bar * 4 * beat
    for note in chord:
        mix(start, tone(note, 4 * beat, "pad"), 0.046)
    for k in range(4):
        bass, gain = (chord[0] - 12, 0.18) if k % 2 == 0 else (chord[2], 0.09)
        mix(start + k * beat, tone(bass, 0.32, "pluck"), gain)
        time = np.arange(3000) / RATE
        jingle = (
            0.5 * np.sin(2 * np.pi * 3710 * time) + 0.3 * np.sin(2 * np.pi * 5033 * time)
            + 0.2 * rng.normal(size=len(time))
        ) * np.exp(-time * 47)
        mix(start + (k + 0.5) * beat, jingle, 0.045)
    for offset, note in zip([0, 1.5, 2.5, 3], melody[bar]):
        position = start + offset * beat
        bell = tone(note, 0.8, "bell")
        mix(position, bell, 0.16)
        mix(position + 0.115, bell, 0.025)

save("lantern-round", song)
cues = {
    "recruit": [79, 86], "unlock": [74, 78, 81, 86], "victory": [67, 71, 74, 79],
    "breach": [49, 43], "loss": [57, 53, 48],
}
for name, notes in cues.items():
    samples = np.zeros(RATE)
    voice = "pluck" if name in ("breach", "loss") else "bell"
    for i, note in enumerate(notes):
        signal = tone(note, 0.45, voice)
        start = i * 3600
        end = start + len(signal)
        samples[start:end] += 0.35 * signal
    save(name, samples[:end])

time = np.arange(2400) / RATE
shot = 0.22 * rng.normal(size=len(time)) + 0.3 * np.sin(2 * np.pi * (440 * time - 1800 * time * time))
save("shot", shot * np.exp(-time * 80))
