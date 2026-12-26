// Rewarded-video abstraction.
//
// No ad network is connected yet, so the UI plays the in-app promo video and the
// game itself grants the heart. To swap in a real network later:
//   1. set HAS_REAL_NETWORK = true once the SDK is loaded,
//   2. implement showRealRewardedAd() to resolve { completed: true } after the
//      network reports a completed view,
//   3. keep the daily cap + heart grant in the profile exactly as they are.
// The game never claims ad revenue anywhere.

export const REWARDED_DAILY_CAP = 5;
export const AD_COIN_REWARD = 40;
export const AD_COIN_DAILY_CAP = 5;
// Best free route (researched 2026-12-26): Google AdSense H5 Games Ads
// (rewarded via Ad Placement API adBreak({type:"reward"})). Needs approved
// AdSense account + site approval + H5 application; owner must open/approve.
// Until then HAS_REAL_NETWORK stays false and the labelled in-app promo plays.
// No ad revenue is claimed anywhere.
export const REWARDED_VIDEO_SECONDS = 20;
export const HAS_REAL_NETWORK = false;

export function rewardedUsedToday(profile, dateKey) {
  if (!profile) return 0;
  return profile.rewarded_hearts_date === dateKey ? profile.rewarded_hearts_today || 0 : 0;
}

export function rewardedRemaining(profile, dateKey) {
  return Math.max(0, REWARDED_DAILY_CAP - rewardedUsedToday(profile, dateKey));
}

export function hasRealRewardedAds() {
  return HAS_REAL_NETWORK;
}

export async function showRealRewardedAd() {
  // Real SDK call goes here (e.g. await network.showRewarded()).
  return { completed: false };
}