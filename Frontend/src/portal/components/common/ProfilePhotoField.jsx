import { Camera, Upload } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../../services/apiClient';
import { compressImageFile } from '../../utils/imageCompression';

export default function ProfilePhotoField({ name, photoUrl, onUploaded }) {
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) { setError('Choose an image file smaller than 8 MB.'); return; }
    setBusy(true); setError('');
    try {
      const dataUrl = await compressImageFile(file, 720);
      setPreview(dataUrl);
      const image = await fetch(dataUrl).then((response) => response.blob());
      const result = await apiRequest('/api/v1/portal/profile/photo', { method: 'PUT', body: image });
      onUploaded(result.data.profilePhotoUrl);
      setPreview('');
    } catch (requestError) {
      setPreview('');
      setError(requestError.message || 'Could not upload this profile photo.');
    } finally { setBusy(false); }
  }
  const displayed = preview || photoUrl;
  return <div className="profile-photo-field"><span>Profile photo</span><div className="profile-photo-control"><span className="profile-photo-preview">{displayed ? <img src={displayed} alt={`${name} profile`}/> : <Camera size={18}/>}</span><label className="button button-outline profile-photo-button"><Upload size={14}/>{busy ? 'Uploading…' : displayed ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} disabled={busy}/></label><small>PNG, JPEG, or WEBP · max 8 MB</small></div>{error && <div className="form-error">{error}</div>}</div>;
}
