import React from 'react';
import { useRouter } from 'expo-router';
import { defaultMethodFor } from '@irtiqa/core';
import { Screen } from '../../ui';
import { CityPicker } from '../../features/city/CityPicker';
import { updatePrayerSettings } from '../../state/store';
import { reschedule } from '../../lib/notifications';

export default function SettingsCity() {
  const router = useRouter();
  return (
    <Screen testID="screen-city">
      <CityPicker
        onPick={(c) => {
          updatePrayerSettings({ cityId: c.id, cityName: c.name, country: c.country, lat: c.lat, lon: c.lon, timezone: c.timezone, method: defaultMethodFor(c.country) });
          void reschedule();
          router.back();
        }}
      />
    </Screen>
  );
}
