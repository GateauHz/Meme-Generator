// Authentication logic using InstantDB
export class Auth {
  constructor() {
    this.user = null;
    this.showingModal = false;
  }

  init() {
    // Subscribe to auth state changes
    db.subscribeAuth((auth) => {
      if (auth.user) {
        this.user = auth.user;
        this.updateAuthUI();
        // Close modal if it's open
        const modal = document.querySelector('.modal');
        if (modal) {
          modal.remove();
          this.showingModal = false;
        }
      } else {
        this.user = null;
        this.updateAuthUI();
      }
    });

    // Set up auth button when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupAuthButton());
    } else {
      this.setupAuthButton();
    }
  }

  setupAuthButton() {
    const authBtn = document.getElementById('authBtn');
    if (!authBtn) {
      console.error('Auth button not found');
      return;
    }

    // Set initial click handler
    authBtn.onclick = () => this.showAuthModal();
  }

  updateAuthUI() {
    const authBtn = document.getElementById('authBtn');
    if (!authBtn) return;

    if (this.user) {
      authBtn.textContent = this.user.email || 'Account';
      authBtn.onclick = () => this.showUserMenu();
    } else {
      authBtn.textContent = 'Sign In';
      authBtn.onclick = () => this.showAuthModal();
    }
  }

  showAuthModal() {
    if (this.showingModal) return;
    this.showingModal = true;

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal__overlay"></div>
      <div class="modal__content">
        <div class="modal__header">
          <h2 class="modal__title">Sign In</h2>
          <button class="modal__close" id="closeModal">×</button>
        </div>
        <div class="modal__body">
          <div id="emailStep">
            <p class="modal__text">Enter your email to receive a verification code</p>
            <input type="email" id="authEmail" class="input" placeholder="your@email.com" />
          </div>
          <div id="codeStep" style="display: none;">
            <p class="modal__text">Enter the 6-digit code sent to <strong id="userEmail"></strong></p>
            <input type="text" id="authCode" class="input" placeholder="000000" maxlength="6" />
          </div>
          <div id="authError" class="error" style="display: none;"></div>
          <div id="authSuccess" class="success" style="display: none;"></div>
        </div>
        <div class="modal__footer">
          <button id="sendCodeBtn" class="btn btn--primary">Send Code</button>
          <button id="verifyCodeBtn" class="btn btn--primary" style="display: none;">Verify Code</button>
          <button id="resendCodeBtn" class="btn" style="display: none;">Resend Code</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    let userEmail = '';

    // Close handlers
    const closeModal = () => {
      modal.remove();
      this.showingModal = false;
    };

    modal.querySelector('#closeModal').addEventListener('click', closeModal);
    modal.querySelector('.modal__overlay').addEventListener('click', closeModal);

    const errorEl = modal.querySelector('#authError');
    const successEl = modal.querySelector('#authSuccess');

    // Send verification code
    modal.querySelector('#sendCodeBtn').addEventListener('click', async () => {
      const email = modal.querySelector('#authEmail').value.trim();
      
      errorEl.style.display = 'none';
      successEl.style.display = 'none';

      if (!email || !email.includes('@')) {
        errorEl.textContent = 'Please enter a valid email address';
        errorEl.style.display = 'block';
        return;
      }

      try {
        await db.auth.sendMagicCode({ email });
        userEmail = email;
        
        // Show code input step
        modal.querySelector('#emailStep').style.display = 'none';
        modal.querySelector('#codeStep').style.display = 'block';
        modal.querySelector('#userEmail').textContent = email;
        modal.querySelector('#sendCodeBtn').style.display = 'none';
        modal.querySelector('#verifyCodeBtn').style.display = 'block';
        modal.querySelector('#resendCodeBtn').style.display = 'block';
        
        successEl.textContent = 'Code sent! Check your email.';
        successEl.style.display = 'block';
        
        // Focus on code input
        setTimeout(() => modal.querySelector('#authCode').focus(), 100);
      } catch (err) {
        errorEl.textContent = 'Failed to send code. Please try again.';
        errorEl.style.display = 'block';
        console.error('Auth error:', err);
      }
    });

    // Verify code
    modal.querySelector('#verifyCodeBtn').addEventListener('click', async () => {
      const code = modal.querySelector('#authCode').value.trim();
      
      errorEl.style.display = 'none';
      successEl.style.display = 'none';

      if (!code || code.length !== 6) {
        errorEl.textContent = 'Please enter the 6-digit code';
        errorEl.style.display = 'block';
        return;
      }

      try {
        await db.auth.signInWithMagicCode({ email: userEmail, code });
        successEl.textContent = 'Signed in successfully!';
        successEl.style.display = 'block';
        
        // Close modal after success
        setTimeout(closeModal, 1500);
      } catch (err) {
        errorEl.textContent = 'Invalid code. Please try again.';
        errorEl.style.display = 'block';
        console.error('Verification error:', err);
      }
    });

    // Resend code
    modal.querySelector('#resendCodeBtn').addEventListener('click', async () => {
      errorEl.style.display = 'none';
      successEl.style.display = 'none';

      try {
        await db.auth.sendMagicCode({ email: userEmail });
        successEl.textContent = 'Code resent! Check your email.';
        successEl.style.display = 'block';
      } catch (err) {
        errorEl.textContent = 'Failed to resend code.';
        errorEl.style.display = 'block';
        console.error('Resend error:', err);
      }
    });

    // Allow enter key to submit
    modal.querySelector('#authEmail').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        modal.querySelector('#sendCodeBtn').click();
      }
    });

    modal.querySelector('#authCode').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        modal.querySelector('#verifyCodeBtn').click();
      }
    });

    // Auto-submit code when 6 digits entered
    modal.querySelector('#authCode').addEventListener('input', (e) => {
      const code = e.target.value;
      if (code.length === 6 && /^\d{6}$/.test(code)) {
        modal.querySelector('#verifyCodeBtn').click();
      }
    });
  }

  showUserMenu() {
    const menu = document.createElement('div');
    menu.className = 'userMenu';
    menu.innerHTML = `
      <div class="userMenu__overlay"></div>
      <div class="userMenu__content">
        <div class="userMenu__email">${this.user.email}</div>
        <button id="signOutBtn" class="btn btn--danger">Sign Out</button>
      </div>
    `;

    document.body.appendChild(menu);

    const closeMenu = () => menu.remove();

    menu.querySelector('.userMenu__overlay').addEventListener('click', closeMenu);
    menu.querySelector('#signOutBtn').addEventListener('click', () => {
      db.auth.signOut();
      closeMenu();
    });
  }

  requireAuth(callback) {
    if (this.user) {
      callback();
    } else {
      this.showAuthModal();
    }
  }

  isSignedIn() {
    return !!this.user;
  }
}

// Create global auth instance
const auth = new Auth();
window.auth = auth;

// Auto-initialize when script loads
if (window.db) {
  auth.init();
}
