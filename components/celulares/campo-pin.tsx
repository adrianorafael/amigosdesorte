/** PIN de 6 números: teclado numérico, escondido como senha (RN-237). */
export function CampoPin(props: { id: string; name: string; novo?: boolean; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  return (
    <input id={props.id} name={props.name} className="input campo-pin" type="password" inputMode="numeric" pattern="[0-9]*"
      // scan-secrets:allow (valores do atributo autocomplete, não credencial)
      autoComplete={props.novo ? 'new-password' : 'current-password'} minLength={6} maxLength={6}
      aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']} required />
  );
}
