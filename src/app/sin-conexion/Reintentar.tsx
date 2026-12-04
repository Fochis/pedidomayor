"use client";

export default function Reintentar() {
  return (
    <button className="btn-principal h-11 px-6" onClick={() => location.reload()}>
      Reintentar
    </button>
  );
}
