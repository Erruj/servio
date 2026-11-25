import type { i18n as I18n } from 'i18next';
const rows: Record<string,[string,string]> = {
  nl: ['We konden je mailbox nog niet bijwerken. We proberen het automatisch opnieuw.','Opnieuw proberen'],
  en: ["We couldn't update your mailbox yet. We'll retry automatically.",'Try again'],
  de: ['Wir konnten dein Postfach noch nicht aktualisieren. Wir versuchen es automatisch erneut.','Erneut versuchen'],
  fr: ["Nous n'avons pas encore pu mettre à jour ta boîte mail. Nous réessaierons automatiquement.",'Réessayer'],
  es: ['Aún no pudimos actualizar tu buzón. Lo volveremos a intentar automáticamente.','Reintentar'],
};
export function registerSyncBannerTranslations(i18n: I18n) {
  for (const [lng,[message,retry]] of Object.entries(rows)) i18n.addResourceBundle(lng,'translation',{syncBanner:{message,retry}},true,true);
}
