import { Redirect } from 'expo-router';

/** Retour du navigateur après le portail : la connexion se termine sur l'écran qui l'a ouverte. */
export default function SsoReturnRoute() {
  return <Redirect href="/" />;
}
