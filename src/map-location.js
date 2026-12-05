const coarse = { enableHighAccuracy: false, timeout: 6500, maximumAge: 120000 };
const precise = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 };

export function readMapLocation(geolocation) {
  return new Promise((resolve, reject) => {
    const success = ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy });
    geolocation.getCurrentPosition(success, (error) => {
      if (error.code === 2 || error.code === 3) {
        geolocation.getCurrentPosition(success, reject, precise);
      } else {
        reject(error);
      }
    }, coarse);
  });
}

export function mapLocationError(error) {
  if (error.code === 1) return 'Location access is off. Allow it in your browser settings or choose a map center.';
  if (error.code === 3) return 'Your device took too long to get a location. Try again or choose a map center.';
  return 'Your device couldn’t provide a location. Try again or choose a map center.';
}
