# Measurement decisions

[日本語](measurement.ja.md)

The current rules on the weight of the shared meter's seed. What the meter does is in [shared-files.md](../shared-files.md#loudness) ("`core/loudness.js`"). How twitch-channel-volume shows a seeded value is in that extension's own records.

## The seed's floor applies whatever window count the stored value carries

- A seed is laid down as `max(MIN_SEED_WINDOWS, stored count)` windows. The floor of 300 windows (30 seconds) applies to a stored value that carries a smaller count as well as to one that carries none.
- A broken stored value is weighted at the floor too, so it holds the gain for longer than a minute. With the target at -18 LUFS and a stored value of one window (400 ms at -8 LUFS), the gain stays at 32% for 60 seconds where about 190% is right, first moves after about 87 seconds, and is 67% after two minutes and 116% after ten.
- The floor and the cap are not moved as a fix for that behaviour. A change to either is put as a question before the code changes.

## The seed's cap is three minutes

- The cap is `MAX_SEED_WINDOWS`, 1800 windows (three minutes).
