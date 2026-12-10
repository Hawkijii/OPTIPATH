import { useEffect, useState } from 'react';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { api } from '../../services/api/optipathApi.js';

export function useProfilePhoto(onError) {
  const [photoUrl, setPhotoUrl] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    api.profile.photo().then((photo) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(photo);
      setPhotoUrl(objectUrl);
    }).catch((error) => {
      if (active && error.status !== 404) onError(error.message || 'Unable to load your profile picture.');
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [onError]);

  return photoUrl;
}

export function ProfilePhotoAvatar({ name, large = false, onError }) {
  const photoUrl = useProfilePhoto(onError);
  return <Avatar large={large} name={name} photo={photoUrl}/>;
}
