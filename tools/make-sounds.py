# tools/make-sounds.py - makes the school's own sounds (sounds/bell.wav and
# sounds/hammer.wav) out of sine waves and noise.
# Run it:  python tools/make-sounds.py
import math, random, struct, wave, os

RATE = 22050
FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds')

def save(name, samples):
    top = max(abs(s) for s in samples)
    with wave.open(os.path.join(FOLDER, name), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(b''.join(struct.pack('<h', int(s / top * 30000)) for s in samples))

# The bell: a few tones that don't quite fit together, fading out.
def bell(t):
    return sum(a * math.sin(2 * math.pi * f * t) * math.exp(-t * d) for f, a, d in
               [(880, 1.0, 3.5), (1108, 0.6, 4.0), (1760, 0.5, 5.0), (2637, 0.3, 7.0), (3520, 0.15, 9.0)])
save('bell.wav', [bell(n / RATE) * min(1, n / 60) for n in range(int(RATE * 1.1))])

# The hammer: a short knock.
random.seed(4)
def hammer(t):
    return math.sin(2 * math.pi * 210 * t) * math.exp(-t * 45) + random.uniform(-0.7, 0.7) * math.exp(-t * 120)
save('hammer.wav', [hammer(n / RATE) for n in range(int(RATE * 0.16))])
