import { useEffect, useRef } from 'react';
import { initGame } from './game/main';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameInitialized = useRef(false);

  useEffect(() => {
    if (canvasRef.current && !gameInitialized.current) {
      gameInitialized.current = true;
      initGame(canvasRef.current);
    }
  }, []);

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0a0a1e',
      overflow: 'hidden',
      margin: 0,
      padding: 0
    }}>
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          imageRendering: 'pixelated',
          maxWidth: '100%',
          maxHeight: '100%'
        }}
      />
    </div>
  );
}
