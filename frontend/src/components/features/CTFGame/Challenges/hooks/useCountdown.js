import { useEffect, useRef, useState } from 'react';

// useCountdown 从 seconds 秒开始倒计时，到 0 时停表；seconds 变化时按新值重新开始。
// 倒计时按截止时刻计算，标签页被节流后回来不会显示偏大的剩余时间。
export default function useCountdown(seconds, enabled = true) {
  // The last tick remembers the seconds it belongs to, so a new value shows at
  // once instead of one frame of the previous countdown.
  const [tick, setTick] = useState({ seconds, timeLeft: seconds });
  const timerRef = useRef(null);

  useEffect(() => {
    if (!enabled || seconds <= 0) return undefined;
    const deadline = Date.now() + seconds * 1000;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTick({ seconds, timeLeft: remaining });
      if (remaining === 0) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
    update();
    timerRef.current = setInterval(update, 1000);
    return () => {
      clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [seconds, enabled]);

  return tick.seconds === seconds ? tick.timeLeft : seconds;
}
