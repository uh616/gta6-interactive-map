import { useEffect, useState } from 'react';

export function useTwitchLive(username: string) {
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let active = true;
    const checkLive = async () => {
      try {
        const res = await fetch(`https://6i6.lol/api/twitch_live?username=${encodeURIComponent(username)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (active) setIsLive(data?.live === true);
      } catch {
        if (active) setIsLive(false);
      }
    };
    checkLive();
    const timer = setInterval(checkLive, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [username]);

  return isLive;
}
