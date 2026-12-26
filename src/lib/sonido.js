// Campanada breve de dos notas, sin archivo de audio.
let contexto;

const campanada = () => {
  [[880, 0], [1318.5, 0.14]].forEach(([tono, espera]) => {
    const desde = contexto.currentTime + espera;
    const nota = contexto.createOscillator();
    const volumen = contexto.createGain();
    nota.frequency.value = tono;
    volumen.gain.setValueAtTime(0.0001, desde);
    volumen.gain.exponentialRampToValueAtTime(0.25, desde + 0.015);
    volumen.gain.exponentialRampToValueAtTime(0.0001, desde + 0.9);
    nota.connect(volumen).connect(contexto.destination);
    nota.start(desde);
    nota.stop(desde + 1);
  });
};

// Los navegadores no dejan sonar una página que nadie ha tocado. En ese caso suena
// con el primer toque. Devuelve una función que lo cancela.
export const sonarCampana = () => {
  if (!window.AudioContext) return () => {};
  contexto ??= new AudioContext();
  if (contexto.state === "running") {
    campanada();
    return () => {};
  }
  let pendiente = true;
  const sonar = () => {
    if (!pendiente) return;
    pendiente = false;
    cancelar();
    campanada();
  };
  const alTocar = () => contexto.resume().then(sonar, () => {});
  const cancelar = () => {
    pendiente = false;
    window.removeEventListener("pointerup", alTocar);
  };
  window.addEventListener("pointerup", alTocar);
  contexto.resume().then(sonar, () => {}); // con la app instalada suele estar permitido
  return cancelar;
};
