"""Usage: python lipsync.py voice.wav > mouth.json   (16-bit WAV, voice only, no music)
Loudness-based mouth timing: a simple starting point, not phoneme recognition."""
import sys,wave,json,numpy as np
w=wave.open(sys.argv[1]);sr=w.getframerate()
a=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,w.getnchannels()).mean(1)
step=sr//12
rms=np.array([np.sqrt(np.mean(a[i:i+step]**2)) for i in range(0,len(a),step)]);m=rms.max() or 1
out=[{"time":round(i/12,3),"mouth":"rest" if v<.08*m else "MBP" if v<.18*m else "E" if v<.4*m else "O" if v<.6*m else "A"} for i,v in enumerate(rms)]
print(json.dumps(out))
