/**
 * PM-209 Kod-2: iç ekran yazı ölçeği. Ekran açıkken kök öğeye `ic-ekran` sınıfı konur; 5 basamaklı ölçek (styles.css sonu)
 * yalnız bu sınıfla çalışır. Dört sekme ve öbür ekranlar etkilenmez. İç içe iki iç ekran olursa sınıf sonuncusu kapanınca kalkar.
 */
import { useLayoutEffect } from "preact/hooks";

let acik = 0;
export function useIcEkran(): void {
  useLayoutEffect(() => {
    acik++;
    document.documentElement.classList.add("ic-ekran");
    return () => { acik = Math.max(0, acik - 1); if (!acik) document.documentElement.classList.remove("ic-ekran"); };
  }, []);
}
