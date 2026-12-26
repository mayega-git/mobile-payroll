import { Redirect, type Href } from 'expo-router';

import { useLandingRoute, useSession } from '@/features/auth';

export default function IndexGate() {
  const { isAuthenticated } = useSession();
  const landing = useLandingRoute();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }
  return <Redirect href={landing.route as Href} />;
}
