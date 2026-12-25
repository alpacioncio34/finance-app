import { router } from 'expo-router';

/** Closes a form. If it was opened directly (a refresh or a link on the web) there is nothing to go back to, so go home. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
