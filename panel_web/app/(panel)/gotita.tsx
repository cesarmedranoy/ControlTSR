import { useId } from "react";

export type EstadoGotita = "reposo" | "saludando" | "pensando" | "hablando";

/**
 * Gotita: la mascota del asistente. Flota y parpadea siempre; saluda con el
 * brazo, piensa con la mano en el mentón y una nube de pensamiento, o mueve la
 * boca al responder. Las animaciones están en globals.css (.gota-*).
 */
export default function Gotita({
  estado = "reposo",
  size = 56,
  className = "",
}: {
  estado?: EstadoGotita;
  size?: number;
  className?: string;
}) {
  const id = useId().replaceAll(":", "");
  return (
    <svg
      viewBox="0 0 140 150"
      width={size}
      height={(size * 150) / 140}
      className={`gota gota--${estado} overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-agua`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#9fdcff" />
          <stop offset="0.55" stopColor="#4f9dff" />
          <stop offset="1" stopColor="#2f6fed" />
        </linearGradient>
        <radialGradient id={`${id}-sombra`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#0f1c33" stopOpacity="0.22" />
          <stop offset="1" stopColor="#0f1c33" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="60" cy="144" rx="30" ry="5" fill={`url(#${id}-sombra)`} />

      <g className="gota-cuerpo">
        <g className="gota-brazo-izq">
          <path d="M23 100 Q10 104 8 116" fill="none" stroke="#2f6fed" strokeWidth="6" strokeLinecap="round" />
          <circle cx="8" cy="117" r="4.5" fill="#4f9dff" />
        </g>

        <path
          d="M60 14 C52 34 20 62 20 96 A40 40 0 0 0 100 96 C100 62 68 34 60 14 Z"
          fill={`url(#${id}-agua)`}
          stroke="#2a63d6"
          strokeWidth="1.5"
        />
        <ellipse
          className="gota-brillo"
          cx="41"
          cy="72"
          rx="6.5"
          ry="13"
          transform="rotate(-22 41 72)"
          fill="#fff"
          opacity="0.6"
        />
        <circle cx="47" cy="54" r="3" fill="#fff" opacity="0.7" />

        <g className="gota-ojos">
          <ellipse cx="47" cy="92" rx="8.5" ry="10" fill="#fff" />
          <ellipse cx="73" cy="92" rx="8.5" ry="10" fill="#fff" />
          <g className="gota-pupilas">
            <circle cx="48" cy="94" r="4.8" fill="#0f1c33" />
            <circle cx="74" cy="94" r="4.8" fill="#0f1c33" />
            <circle cx="49.8" cy="92" r="1.6" fill="#fff" />
            <circle cx="75.8" cy="92" r="1.6" fill="#fff" />
          </g>
        </g>

        <ellipse cx="37" cy="107" rx="5.5" ry="3.2" fill="#ff8fb1" opacity="0.55" />
        <ellipse cx="83" cy="107" rx="5.5" ry="3.2" fill="#ff8fb1" opacity="0.55" />

        {estado === "hablando" ? (
          <ellipse className="gota-boca-abierta" cx="60" cy="112" rx="6.5" ry="5.5" fill="#0f1c33" />
        ) : estado === "pensando" ? (
          <path d="M54 112 Q60 109 66 112" fill="none" stroke="#0f1c33" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M51 108 Q60 118 69 108" fill="none" stroke="#0f1c33" strokeWidth="3" strokeLinecap="round" />
        )}

        <g className="gota-brazo-der">
          <path d="M97 100 Q110 104 112 116" fill="none" stroke="#2f6fed" strokeWidth="6" strokeLinecap="round" />
          <circle cx="112" cy="117" r="4.5" fill="#4f9dff" />
        </g>
      </g>

      {estado === "pensando" && (
        <g className="gota-nube">
          <circle cx="98" cy="44" r="3" fill="#fff" stroke="#c9d6ea" strokeWidth="1.2" />
          <circle cx="106" cy="33" r="4.5" fill="#fff" stroke="#c9d6ea" strokeWidth="1.2" />
          <rect x="104" y="2" width="36" height="22" rx="11" fill="#fff" stroke="#c9d6ea" strokeWidth="1.2" />
          <g>
            <circle className="gota-punto" cx="114" cy="13" r="2.6" fill="#2f6fed" />
            <circle className="gota-punto" cx="122" cy="13" r="2.6" fill="#2f6fed" />
            <circle className="gota-punto" cx="130" cy="13" r="2.6" fill="#2f6fed" />
          </g>
        </g>
      )}
    </svg>
  );
}
