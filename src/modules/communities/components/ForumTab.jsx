import React, { useState } from 'react';
import ThreadList from './forum/ThreadList';
import ThreadDetail from './forum/ThreadDetail';
import CreateThread from './forum/CreateThread';

export default function ForumTab({ communityId, canPost, onJoin }) {
  const [view, setView] = useState('list'); // 'list', 'create', 'detail'
  const [selectedThread, setSelectedThread] = useState(null);

  const handleSelectThread = (thread) => {
    setSelectedThread(thread);
    setView('detail');
  };

  const handleBack = () => {
    setView('list');
    setSelectedThread(null);
  };

  const handleThreadCreated = () => {
    setView('list');
  };

  if (view === 'create') {
    return <CreateThread communityId={communityId} onBack={handleBack} onCreated={handleThreadCreated} />;
  }

  if (view === 'detail' && selectedThread) {
    return <ThreadDetail thread={selectedThread} communityId={communityId} onBack={handleBack} />;
  }

  return (
    <ThreadList
      communityId={communityId}
      onSelectThread={handleSelectThread}
      canPost={canPost}
      onCreateThread={canPost ? () => setView('create') : onJoin}
    />
  );
}
