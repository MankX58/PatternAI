import { useState } from 'react';
import './index.css';
import './App.css';
import { designs } from '@freesewing/collection';
import { GalleryView } from './views/GalleryView';
import { StudioView } from './views/StudioView';
import { ProfileView } from './views/ProfileView';

const readFavs = (sub) => (sub ? JSON.parse(localStorage.getItem(`patternAI_favs_${sub}`)) || [] : []);

// La sesión llega del shell (Better Auth); user = { sub, name, picture, email } como en el prototipo.
function App({ user, login, logout }) {
  const isAuthenticated = !!user;
  const loginWithRedirect = login;
  const [appMode, setAppMode] = useState('gallery'); 
  const [viewMode, setViewMode] = useState('line'); 
  const [galleryViewMode, setGalleryViewMode] = useState('photo'); 
  const [favState, setFavState] = useState({ sub: undefined, list: [] });
  const [isLightMode, setIsLightMode] = useState(false);

  const defaultPattern = Object.entries(designs)[0];
  const [selectedPattern, setSelectedPattern] = useState({
    name: defaultPattern[0],
    fullName: (new defaultPattern[1]()).designConfig?.data?.name || defaultPattern[0],
    Design: defaultPattern[1],
    editorUrl: `https://freesewing.eu/editor/#s=${encodeURIComponent(JSON.stringify({ design: defaultPattern[0], view: 'measurements' }))}`
  });

  // Favoritos derivados de la usuaria actual (sin setState en efecto). Pasan a la BD en la Fase 2.
  const favorites = favState.sub === user?.sub ? favState.list : readFavs(user?.sub);

  const toggleFavorite = (name, e) => {
    if(e) e.stopPropagation();
    if (!user?.sub) return;
    let newFavs = favorites.includes(name) ? favorites.filter(f => f !== name) : [...favorites, name];
    setFavState({ sub: user.sub, list: newFavs });
    localStorage.setItem(`patternAI_favs_${user.sub}`, JSON.stringify(newFavs));
  };

  const toggleTheme = () => {
    setIsLightMode(!isLightMode);
    document.body.setAttribute('data-theme', !isLightMode ? 'light' : 'dark');
  };

  const selectPatternAndGoToStudio = (name, fullName, Design) => {
    const editorState = JSON.stringify({ design: name, view: 'measurements' });
    const editorUrl = `https://freesewing.eu/editor/#s=${encodeURIComponent(editorState)}`;
    setSelectedPattern({ name, fullName, editorUrl, Design });
    setViewMode(galleryViewMode);
    setAppMode('studio');
  };

  let view;
  if (appMode === 'gallery') {
    view = (
      <GalleryView 
        galleryViewMode={galleryViewMode} setGalleryViewMode={setGalleryViewMode}
        isLightMode={isLightMode} toggleTheme={toggleTheme}
        isAuthenticated={isAuthenticated} user={user} loginWithRedirect={loginWithRedirect}
        setAppMode={setAppMode} favorites={favorites} toggleFavorite={toggleFavorite}
        selectPatternAndGoToStudio={selectPatternAndGoToStudio}
      />
    );
  } else if (appMode === 'profile' && isAuthenticated) {
    view = (
      <ProfileView 
        user={user} logout={logout} setAppMode={setAppMode}
        favorites={favorites} toggleFavorite={toggleFavorite}
        selectPatternAndGoToStudio={selectPatternAndGoToStudio}
      />
    );
  } else {
    view = (
    <StudioView 
      setAppMode={setAppMode} viewMode={viewMode} setViewMode={setViewMode}
      galleryViewMode={galleryViewMode} isLightMode={isLightMode} toggleTheme={toggleTheme}
      isAuthenticated={isAuthenticated} user={user} loginWithRedirect={loginWithRedirect}
      selectedPattern={selectedPattern} setSelectedPattern={setSelectedPattern}
    />
    );
  }
  return <div className="prototipo">{view}</div>;
}

export default App;
