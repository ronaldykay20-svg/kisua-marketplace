import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { videoSozinho } from "@/lib/movimento";

// Vídeo metido numa página (anúncios). No computador corre sozinho e sem som;
// no telemóvel fica parado no primeiro quadro, com o botão de ver.
const VideoPagina = ({ src, className = "" }: { src: string; className?: string }) => {
  const [auto] = useState(videoSozinho);
  const video = useRef<HTMLVideoElement>(null);
  const [aCorrer, setACorrer] = useState(false);

  if (auto) return <video src={src} className={className} autoPlay muted loop playsInline />;

  const alternar = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <span className="relative block w-full h-full" onClick={alternar}>
      <video ref={video} src={`${src}#t=0.1`} className={className} muted loop playsInline preload="metadata"
        onPlaying={() => setACorrer(true)} onPause={() => setACorrer(false)} />
      {!aCorrer && (
        <span aria-label="Ver o vídeo" role="button" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-black/60 border-2 border-white/80 flex items-center justify-center">
          <Play className="w-5 h-5 text-white fill-white ml-0.5" />
        </span>
      )}
    </span>
  );
};

export default VideoPagina;
