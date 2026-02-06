// Feed page logic
let currentUser = null;
let memes = [];
let upvotes = [];

// Wait for db to be ready
function initFeed() {
  if (!window.db) {
    console.error('Database not initialized');
    return;
  }

  // Initialize auth
  if (window.auth) {
    window.auth.init();
  }

  // Subscribe to auth changes
  window.db.subscribeAuth((auth) => {
    currentUser = auth.user || null;
    renderFeed();
  });

  // Subscribe to memes and upvotes
  window.db.subscribeQuery(
    { 
      memes: {},
      upvotes: {}
    },
    (resp) => {
      if (resp.error) {
        console.error("Query error:", resp.error);
        return;
      }

      memes = resp.data.memes || [];
      upvotes = resp.data.upvotes || [];
      
      // Sort by newest first
      memes.sort((a, b) => b.createdAt - a.createdAt);
      
      renderFeed();
    }
  );
}

// Initialize when script loads
initFeed();

function renderFeed() {
  const feedContainer = document.getElementById("feedContainer");
  const emptyState = document.getElementById("emptyState");

  if (!memes || memes.length === 0) {
    feedContainer.style.display = "none";
    emptyState.style.display = "flex";
    return;
  }

  feedContainer.style.display = "grid";
  emptyState.style.display = "none";
  feedContainer.innerHTML = "";

  for (const meme of memes) {
    const card = createMemeCard(meme);
    feedContainer.appendChild(card);
  }
}

function createMemeCard(meme) {
  const card = document.createElement("div");
  card.className = "memeCard";

  // Check if current user has upvoted this meme
  const userUpvoted = currentUser && upvotes.some(
    (upvote) => upvote.memeId === meme.id && upvote.userId === currentUser.id
  );

  // Calculate upvote count
  const upvoteCount = upvotes.filter((u) => u.memeId === meme.id).length;

  card.innerHTML = `
    <div class="memeCard__image">
      <img src="${meme.imageData}" alt="Meme" />
    </div>
    <div class="memeCard__footer">
      <button class="upvoteBtn ${userUpvoted ? 'upvoteBtn--active' : ''}" data-meme-id="${meme.id}">
        <svg width="20" height="20" fill="${userUpvoted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path d="M12 19V5M5 12l7-7 7 7"/>
        </svg>
        <span>${upvoteCount}</span>
      </button>
      <div class="memeCard__meta">
        <span class="memeCard__date">${formatDate(meme.createdAt)}</span>
      </div>
    </div>
  `;

  // Attach upvote handler
  const upvoteBtn = card.querySelector(".upvoteBtn");
  upvoteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    handleUpvote(meme.id, userUpvoted);
  });

  // Attach click handler to image for lightbox
  const memeImage = card.querySelector(".memeCard__image img");
  memeImage.style.cursor = "pointer";
  memeImage.addEventListener("click", () => openLightbox(meme.id));

  return card;
}

async function handleUpvote(memeId, alreadyUpvoted) {
  // Require auth
  if (!currentUser) {
    window.auth.showAuthModal();
    return;
  }

  try {
    if (alreadyUpvoted) {
      // Remove upvote
      const upvoteToRemove = upvotes.find(
        (u) => u.memeId === memeId && u.userId === currentUser.id
      );
      
      if (upvoteToRemove) {
        await window.db.transact(
          window.instantTx.upvotes[upvoteToRemove.id].delete()
        );
      }
    } else {
      // Add upvote
      const upvoteId = window.instantId();
      await window.db.transact(
        window.instantTx.upvotes[upvoteId].update({
          memeId,
          userId: currentUser.id,
          createdAt: Date.now(),
        })
      );
    }
  } catch (err) {
    console.error("Failed to toggle upvote:", err);
  }
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  
  return date.toLocaleDateString();
}

// Lightbox functionality
let currentLightboxIndex = 0;
let lightboxKeyboardHandler = null;

function openLightbox(memeId) {
  const memeIndex = memes.findIndex((m) => m.id === memeId);
  if (memeIndex === -1) return;
  
  showLightboxModal(memeIndex);
}

function showLightboxModal(index) {
  currentLightboxIndex = index;
  const meme = memes[currentLightboxIndex];
  
  // Check if current user has upvoted this meme
  const userUpvoted = currentUser && upvotes.some(
    (upvote) => upvote.memeId === meme.id && upvote.userId === currentUser.id
  );
  
  // Calculate upvote count
  const upvoteCount = upvotes.filter((u) => u.memeId === meme.id).length;
  
  // Create lightbox
  const lightbox = document.createElement("div");
  lightbox.className = "lightbox";
  lightbox.innerHTML = `
    <div class="lightbox__overlay"></div>
    <div class="lightbox__container">
      <button class="lightbox__close" aria-label="Close">×</button>
      <button class="lightbox__nav lightbox__nav--prev" ${currentLightboxIndex === 0 ? 'disabled' : ''} aria-label="Previous">
        <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <button class="lightbox__nav lightbox__nav--next" ${currentLightboxIndex === memes.length - 1 ? 'disabled' : ''} aria-label="Next">
        <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path d="M9 18l6-6-6-6"/>
        </svg>
      </button>
      <div class="lightbox__content">
        <img src="${meme.imageData}" alt="Meme" class="lightbox__image" />
        <div class="lightbox__actions">
          <button class="lightbox__upvote upvoteBtn ${userUpvoted ? 'upvoteBtn--active' : ''}" data-meme-id="${meme.id}">
            <svg width="20" height="20" fill="${userUpvoted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M12 19V5M5 12l7-7 7 7"/>
            </svg>
            <span>${upvoteCount}</span>
          </button>
          <div class="lightbox__meta">
            <span class="memeCard__date">${formatDate(meme.createdAt)}</span>
          </div>
          <button class="lightbox__download btn">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>
            </svg>
            Download
          </button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(lightbox);
  document.body.style.overflow = "hidden"; // Prevent body scroll
  
  // Attach event listeners
  const closeBtn = lightbox.querySelector(".lightbox__close");
  const overlay = lightbox.querySelector(".lightbox__overlay");
  const prevBtn = lightbox.querySelector(".lightbox__nav--prev");
  const nextBtn = lightbox.querySelector(".lightbox__nav--next");
  const upvoteBtn = lightbox.querySelector(".lightbox__upvote");
  const downloadBtn = lightbox.querySelector(".lightbox__download");
  
  closeBtn.addEventListener("click", closeLightbox);
  overlay.addEventListener("click", closeLightbox);
  prevBtn.addEventListener("click", () => navigateLightbox(-1));
  nextBtn.addEventListener("click", () => navigateLightbox(1));
  upvoteBtn.addEventListener("click", () => handleLightboxUpvote(meme.id, userUpvoted));
  downloadBtn.addEventListener("click", () => downloadMemeFromLightbox(meme));
  
  // Keyboard shortcuts
  lightboxKeyboardHandler = (e) => {
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft" && currentLightboxIndex > 0) navigateLightbox(-1);
    if (e.key === "ArrowRight" && currentLightboxIndex < memes.length - 1) navigateLightbox(1);
  };
  document.addEventListener("keydown", lightboxKeyboardHandler);
}

function closeLightbox() {
  const lightbox = document.querySelector(".lightbox");
  if (lightbox) {
    lightbox.remove();
  }
  document.body.style.overflow = ""; // Restore body scroll
  
  // Remove keyboard listener
  if (lightboxKeyboardHandler) {
    document.removeEventListener("keydown", lightboxKeyboardHandler);
    lightboxKeyboardHandler = null;
  }
}

function navigateLightbox(direction) {
  const newIndex = currentLightboxIndex + direction;
  
  // Boundary check
  if (newIndex < 0 || newIndex >= memes.length) return;
  
  // Close current lightbox and open new one
  closeLightbox();
  showLightboxModal(newIndex);
}

async function handleLightboxUpvote(memeId, alreadyUpvoted) {
  // Require auth
  if (!currentUser) {
    window.auth.showAuthModal();
    return;
  }
  
  // Call existing upvote function
  await handleUpvote(memeId, alreadyUpvoted);
  
  // Update lightbox UI
  const lightbox = document.querySelector(".lightbox");
  if (lightbox) {
    const meme = memes[currentLightboxIndex];
    const newUserUpvoted = currentUser && upvotes.some(
      (upvote) => upvote.memeId === meme.id && upvote.userId === currentUser.id
    );
    const newUpvoteCount = upvotes.filter((u) => u.memeId === meme.id).length;
    
    const upvoteBtn = lightbox.querySelector(".lightbox__upvote");
    if (upvoteBtn) {
      upvoteBtn.className = `lightbox__upvote upvoteBtn ${newUserUpvoted ? 'upvoteBtn--active' : ''}`;
      upvoteBtn.querySelector("svg").setAttribute("fill", newUserUpvoted ? "currentColor" : "none");
      upvoteBtn.querySelector("span").textContent = newUpvoteCount;
    }
  }
}

function downloadMemeFromLightbox(meme) {
  // Convert base64 to blob
  const base64Data = meme.imageData.split(',')[1];
  const byteCharacters = atob(base64Data);
  const byteNumbers = new Array(byteCharacters.length);
  
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: 'image/png' });
  
  // Create download link
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `meme-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
