import { useState } from "react";
import "./RatingStars.css";

function RatingStars({
  value = 0,
  onChange,
  label = "Nota",
  disabled = false,
  className = "",
}) {
  const [notaEmFoco, setNotaEmFoco] = useState(0);
  const interativo = typeof onChange === "function";
  const notaNumerica = Number(value) || 0;
  const notaExibida = interativo && notaEmFoco ? notaEmFoco : notaNumerica;
  const classe = `rating-stars ${interativo ? "rating-stars-interactive" : "rating-stars-display"} ${className}`.trim();

  if (!interativo) {
    return (
      <span
        className={classe}
        role="img"
        aria-label={`${label}: ${notaNumerica.toFixed(2)} de 5 estrelas`}
      >
        {Array.from({ length: 5 }, (_, index) => {
          const preenchimento = Math.max(
            0,
            Math.min(1, notaNumerica - index),
          );

          return (
            <span
              className="rating-star"
              key={index}
              style={{ "--star-fill": `${preenchimento * 100}%` }}
              aria-hidden="true"
            >
              ★
            </span>
          );
        })}
      </span>
    );
  }

  return (
    <span
      className={classe}
      role="group"
      aria-label={label}
      onMouseLeave={() => setNotaEmFoco(0)}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const nota = index + 1;
        const preenchimento = Math.max(
          0,
          Math.min(1, notaExibida - index),
        );

        return (
          <button
            className="rating-star-button"
            key={nota}
            type="button"
            aria-label={`${nota} ${nota === 1 ? "estrela" : "estrelas"}`}
            aria-pressed={notaNumerica === nota}
            title={`${nota} de 5 estrelas`}
            disabled={disabled}
            onMouseEnter={() => setNotaEmFoco(nota)}
            onFocus={() => setNotaEmFoco(nota)}
            onBlur={() => setNotaEmFoco(0)}
            onClick={() => onChange(String(nota))}
          >
            <span
              className="rating-star"
              style={{ "--star-fill": `${preenchimento * 100}%` }}
              aria-hidden="true"
            >
              ★
            </span>
          </button>
        );
      })}
    </span>
  );
}

export default RatingStars;
