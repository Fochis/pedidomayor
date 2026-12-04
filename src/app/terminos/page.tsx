import type { Metadata } from "next";
import Link from "next/link";
import PaginaLegal from "@/components/PaginaLegal";
import CanalContacto from "@/components/CanalContacto";

export const metadata: Metadata = { title: "Términos de uso · PedidoMayor" };

export default function Terminos() {
  return (
    <PaginaLegal titulo="Términos de uso">
      <p>
        PedidoMayor es una <b>aplicación en desarrollo</b> que permite a negocios de todo el Perú publicar un catálogo mayorista y
        recibir pedidos por WhatsApp. Al crear una cuenta o usar un catálogo aceptas estos términos.
      </p>

      <h2>1. Qué hace PedidoMayor (y qué no)</h2>
      <ul>
        <li>Te damos la herramienta: catálogo, panel de pedidos, stock y diseño.</li>
        <li><b>No vendemos, no cobramos y no enviamos productos.</b> La venta es entre el negocio y su cliente; el pago (Yape, Plin, transferencia u otro) y el envío por agencia los acuerdan ellos directamente.</li>
        <li>Por estar en desarrollo, el servicio es gratuito y puede cambiar, tener fallas o interrumpirse. Lo ofrecemos “tal cual”, sin garantías de disponibilidad.</li>
      </ul>

      <h2>2. Si tienes un negocio (dueño de cuenta)</h2>
      <ul>
        <li>Debes ser mayor de edad y dar datos verdaderos de tu negocio.</li>
        <li>Eres responsable de tus productos, precios, stock, fotos, entregas, cobros, comprobantes y de cumplir las normas que te correspondan (por ejemplo, tributarias y de protección al consumidor).</li>
        <li>Cuida tu contraseña: lo que se haga con tu cuenta es tu responsabilidad. Si crees que alguien entró, cámbiala y usa “Cerrar sesión en todos los equipos”.</li>
        <li>Los datos de tus clientes que recibes (nombre, celular, ciudad, DNI en el mensaje) solo puedes usarlos para atender sus pedidos. No los vendas ni los uses para enviar publicidad sin su permiso.</li>
      </ul>

      <h2>3. Lo que no está permitido</h2>
      <ul>
        <li>Publicar productos ilegales, falsificados, robados o peligrosos.</li>
        <li>Hacerse pasar por otra persona o negocio, o usar marcas ajenas sin permiso.</li>
        <li>Enviar pedidos falsos, spam o intentar dañar, saturar o vulnerar la aplicación.</li>
      </ul>
      <p>Podemos ocultar contenido o suspender cuentas que incumplan estos puntos.</p>

      <h2>4. Si compras en un catálogo (cliente)</h2>
      <ul>
        <li>Tu pedido se envía por WhatsApp directamente al negocio. Él confirma precios finales, disponibilidad, pago y envío.</li>
        <li>Cualquier reclamo sobre el producto, el pago o el envío lo atiende el negocio.</li>
      </ul>

      <h2>5. Pagos, cancelaciones y reembolsos</h2>
      <ul>
        <li><b>PedidoMayor no cobra.</b> Usar la aplicación es gratis y no pedimos tarjeta. El plan Pro lo activa el administrador sin cobro dentro de la aplicación. Como no hay pagos, no hay nada que reembolsar ni suscripciones que cancelar.</li>
        <li><b>Compras en una tienda:</b> el pago (Yape, Plin, transferencia u otro) se hace directamente al negocio. Los cambios, devoluciones y reembolsos los acuerdas con él, según su política y el Código de Protección y Defensa del Consumidor.</li>
        <li><b>Envío:</b> el total del pedido es solo de los productos. El costo de envío lo cobra la agencia (normalmente al recoger) o el negocio te lo indica al confirmar.</li>
        <li>Si ya no quieres usar PedidoMayor, puedes eliminar tu cuenta tú mismo en <b>Perfil → Eliminar mi cuenta</b>, sin llamar ni escribir a nadie.</li>
      </ul>

      <h2>6. Tus datos</h2>
      <p>
        Cómo usamos y protegemos la información está explicado en la <Link className="font-semibold text-mag" href="/privacidad">Política de privacidad</Link>.
      </p>

      <h2>7. Cambios y ley aplicable</h2>
      <p>
        Podemos actualizar estos términos; publicaremos la fecha de la última versión en esta página. Se rigen por las leyes de la República del Perú.
      </p>

      <h2>8. Contacto</h2>
      <p>Para dudas o reportes escríbenos a <CanalContacto />.</p>
    </PaginaLegal>
  );
}
