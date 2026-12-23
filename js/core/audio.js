let audioCtx = null;

export const AudioFX = {
  beep(freq, dur = 0.05, vol = 0.12, enabled = true) {
    if (!enabled) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    osc.type = 'triangle';
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  },

  checkSegmentSounds(seg, t, playedEvents, enabled) {
    if (t >= seg.tBounce && !playedEvents.has('b')) {
      playedEvents.add('b');
      this.beep(seg.direction === 'opp_to_near' ? 1050 : 880, 0.045, 0.11, enabled);
    }
    if (t >= 0.01 && !playedEvents.has('h')) {
      playedEvents.add('h');
      if (seg.isBlock) {
        this.beep(780, 0.035, 0.11, enabled);
      } else {
        this.beep(seg.sh.swing === 'topspin' ? 420 : 620, 0.045, 0.12, enabled);
      }
    }
  }
};