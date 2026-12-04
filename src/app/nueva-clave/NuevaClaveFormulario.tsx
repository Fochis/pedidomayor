"use client";

import { useRouter } from "next/navigation";
import CambiarClave from "@/components/CambiarClave";

export default function NuevaClaveFormulario() {
  const router = useRouter();
  return <CambiarClave alTerminar={() => setTimeout(() => router.push("/panel"), 1500)} />;
}
