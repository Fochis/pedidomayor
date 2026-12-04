import type { Metadata } from "next";
import PaginaLegal from "@/components/PaginaLegal";
import CanalContacto from "@/components/CanalContacto";

export const metadata: Metadata = { title: "Política de privacidad · PedidoMayor" };

export default function Privacidad() {
  return (
    <PaginaLegal titulo="Política de privacidad">
      <p>
        En PedidoMayor (aplicación en desarrollo) cuidamos los datos personales de acuerdo con la <b>Ley N.° 29733, Ley de Protección de Datos
        Personales</b>, y su reglamento. Aquí te contamos qué datos usamos, para qué y cómo puedes ejercer tus derechos.
      </p>

      <h2>1. Datos de los clientes que hacen pedidos</h2>
      <ul>
        <li><b>Qué guardamos:</b> nombre y apellido, número de celular, ciudad de envío, agencia, forma de pago y los productos del pedido.</li>
        <li><b>Tu DNI no se guarda</b> en nuestra base de datos: solo viaja dentro del mensaje de WhatsApp que tú envías a la tienda, porque la agencia lo pide para entregarte el paquete.</li>
        <li><b>Para qué:</b> únicamente para que la tienda que elegiste atienda tu pedido (confirmar pago, enviarlo y avisarte).</li>
        <li><b>Quién los ve:</b> solo la tienda a la que le hiciste el pedido. Ninguna otra tienda ni persona puede verlos.</li>
        <li><b>Comprobante de pago (opcional):</b> si subes la captura de tu pago, se guarda en una carpeta privada que solo puede ver la tienda de tu pedido, para confirmar tu pago.</li>
        <li>Para evitar pedidos falsos guardamos por 24 horas una huella irreversible de la conexión (no la dirección IP) y el celular.</li>
      </ul>

      <h2>2. Datos de los negocios (dueños de cuenta)</h2>
      <ul>
        <li>Correo y contraseña para entrar (la contraseña se guarda cifrada; nadie, ni nosotros, puede leerla).</li>
        <li>Datos del negocio que decides mostrar en tu catálogo: nombre, WhatsApp, logo, ciudad, horario, dirección, RUC, formas de pago y agencias. <b>Estos son públicos</b> para que tus clientes te encuentren.</li>
        <li>Tu nombre personal (opcional) es privado: solo se usa para saludarte en tu panel.</li>
        <li><b>Si eres ayudante de una tienda:</b> te pedimos nombre y apellido, DNI y celular. Solo los ve el dueño de esa tienda, para saber quién atiende sus pedidos. Deja de verlos cuando dejas de ser su ayudante, y se borran si eliminas tu cuenta.</li>
      </ul>

      <h2>3. Datos que quedan en tu navegador</h2>
      <p>
        Para que sea más cómodo, tu navegador recuerda el carrito, tu nombre y celular del último pedido (nunca el DNI) y, en el caso de los
        negocios, la sesión iniciada y el contador de intentos fallidos. <b>No usamos cookies de publicidad ni de rastreo.</b> Puedes borrar estos datos desde la configuración de tu navegador.
      </p>

      <h2>4. Dónde se guardan</h2>
      <p>
        Usamos proveedores con altos estándares de seguridad: <b>Supabase</b> (base de datos, con servidores en São Paulo, Brasil) y
        <b> Vercel</b> (publicación de la página). Esto implica una transferencia de datos fuera del Perú, necesaria para prestar el servicio.
        Los datos viajan cifrados (HTTPS) y cada negocio solo puede acceder a lo suyo.
      </p>

      <h2>5. Cuánto tiempo</h2>
      <ul>
        <li>Los pedidos (y su comprobante de pago, si lo subiste) se conservan mientras la tienda tenga su cuenta, para su historial de ventas, salvo que pidas que se borren.</li>
        <li>Si un negocio elimina su cuenta (en <b>Perfil → Eliminar mi cuenta</b>), se borran al momento su catálogo, productos, fotos, pedidos y comprobantes de pago.</li>
      </ul>

      <h2>6. Tus derechos</h2>
      <p>
        Puedes pedir <b>acceder, corregir, cancelar (borrar) u oponerte</b> al uso de tus datos (derechos ARCO). Si tienes una cuenta, puedes ver y corregir tus datos en tu panel y borrarlo todo en <b>Perfil → Eliminar mi cuenta</b>. Si hiciste un pedido, puedes
        pedírselo directamente a la tienda o escribirnos a <CanalContacto />. Te responderemos dentro de los plazos de ley. Si no quedas
        conforme, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia.
      </p>

      <h2>7. Menores de edad</h2>
      <p>PedidoMayor está pensado para negocios y compras mayoristas. No está dirigido a menores de edad.</p>

      <h2>8. Cambios</h2>
      <p>Si cambiamos esta política, actualizaremos la fecha de arriba. Los cambios importantes los avisaremos en la aplicación.</p>
    </PaginaLegal>
  );
}
