const VALID_MOODS = ["😊", "😐", "😔", "😡", "😴"];

const authForm = document.querySelector("#authForm");
const loginMode = document.querySelector("#loginMode");
const signupMode = document.querySelector("#signupMode");
const usernameField = document.querySelector("#usernameField");
const usernameInput = document.querySelector("#usernameInput");
const emailInput = document.querySelector("#emailInput");
const passwordInput = document.querySelector("#passwordInput");
const authMessage = document.querySelector("#authMessage");
const authSubmit = document.querySelector("#authSubmit");
const accountCard = document.querySelector("#accountCard");
const currentUsername = document.querySelector("#currentUsername");
const logoutButton = document.querySelector("#logoutButton");
const composerCard = document.querySelector("#composerCard");
const dayText = document.querySelector("#dayText");
const postButton = document.querySelector("#postButton");
const composerMessage = document.querySelector("#composerMessage");
const moodButtons = document.querySelectorAll(".mood-option");
const feed = document.querySelector("#feed");
const postCount = document.querySelector("#postCount");

let authMode = "login";
let selectedMood = VALID_MOODS[0];
let currentUser = null;
let posts = [];
const config = window.DAYLOG_CONFIG || {};
const supabase =
  config.supabaseUrl && config.supabasePublishableKey && window.supabase
    ? window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey)
    : null;

function setAuthMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle("error", isError);
}

function setComposerMessage(message, isError = false) {
  composerMessage.textContent = message;
  composerMessage.classList.toggle("error", isError);
}

function setMessage(message, isError = false) {
  if (currentUser) {
    setComposerMessage(message, isError);
    return;
  }

  setAuthMessage(message, isError);
}

function setAuthMode(nextMode) {
  authMode = nextMode;
  const isSignup = authMode === "signup";

  usernameField.hidden = !isSignup;
  usernameInput.required = isSignup;
  passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
  authSubmit.textContent = isSignup ? "Create account" : "Log in";
  loginMode.classList.toggle("selected", !isSignup);
  signupMode.classList.toggle("selected", isSignup);
  loginMode.setAttribute("aria-pressed", String(!isSignup));
  signupMode.setAttribute("aria-pressed", String(isSignup));
  setAuthMessage("");
}

function renderAuthState() {
  const isLoggedIn = Boolean(currentUser);
  const isReady = Boolean(supabase);

  authForm.hidden = isLoggedIn;
  accountCard.hidden = !isLoggedIn;
  currentUsername.textContent = isLoggedIn ? `@${currentUser.username}` : "";
  composerCard.classList.toggle("composer-locked", !isLoggedIn || !isReady);
  dayText.disabled = !isLoggedIn || !isReady;
  postButton.disabled = !isLoggedIn || !isReady;
  authSubmit.disabled = !isReady;

  moodButtons.forEach((button) => {
    button.disabled = !isLoggedIn || !isReady;
  });

  renderPosts();
}

async function getProfile(user) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username")
    .eq("id", user.id)
    .single();

  if (error) {
    throw new Error("Could not load your DayLog profile.");
  }

  return {
    id: user.id,
    email: user.email,
    username: data.username,
  };
}

function formatTimestamp(createdAt) {
  const date = new Date(createdAt);
  const secondsAgo = Math.floor((Date.now() - date.getTime()) / 1000);

  if (secondsAgo < 60) {
    return "Just now";
  }

  if (secondsAgo < 3600) {
    const minutes = Math.floor(secondsAgo / 60);
    return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  }

  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function updateMoodSelection(nextMood) {
  selectedMood = nextMood;

  moodButtons.forEach((button) => {
    const isSelected = button.dataset.mood === selectedMood;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-checked", String(isSelected));
  });
}

async function loadSession() {
  if (!supabase) {
    setAuthMessage("DayLog is still being set up.");
    renderAuthState();
    return;
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      currentUser = null;
    } else {
      currentUser = await getProfile(user);
    }
  } catch {
    currentUser = null;
  }

  renderAuthState();
}

async function loadPosts() {
  if (!supabase) {
    feed.innerHTML = "";
    postCount.textContent = "";

    const emptyState = document.createElement("p");
    emptyState.className = "empty-state";
    emptyState.textContent = "DayLog is still being set up.";
    feed.append(emptyState);
    return;
  }

  try {
    const { data, error } = await supabase
      .from("posts")
      .select("id, mood, text, created_at, profiles(username), likes(user_id)")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    posts = data.map((post) => {
      const likes = Array.isArray(post.likes) ? post.likes : [];

      return {
        id: post.id,
        username: post.profiles?.username || "Anonymous",
        mood: post.mood,
        text: post.text,
        likes: likes.length,
        likedByMe: currentUser ? likes.some((like) => like.user_id === currentUser.id) : false,
        createdAt: post.created_at,
      };
    });
    renderPosts();
  } catch {
    feed.innerHTML = "";
    postCount.textContent = "";

    const emptyState = document.createElement("p");
    emptyState.className = "empty-state";
    emptyState.textContent = "Could not load posts right now. Please try again.";
    feed.append(emptyState);
  }
}

async function submitAuth(event) {
  event.preventDefault();
  setAuthMessage("");

  if (!supabase) {
    setAuthMessage("DayLog is still being set up.", true);
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  try {
    if (authMode === "signup") {
      const username = usernameInput.value.trim();

      if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
        throw new Error("Choose a username with 3 to 24 letters, numbers, or underscores.");
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username },
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        throw error;
      }

      passwordInput.value = "";

      if (!data.session) {
        setAuthMode("login");
        setAuthMessage("Check your email to confirm your account, then log in.");
        return;
      }

      currentUser = await getProfile(data.user);
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        throw error;
      }

      currentUser = await getProfile(data.user);
      passwordInput.value = "";
    }

    renderAuthState();
    await loadPosts();
    dayText.focus();
  } catch (error) {
    setAuthMessage(error.message || "Could not complete that request.", true);
  }
}

async function logout() {
  try {
    if (supabase) {
      await supabase.auth.signOut();
    }
  } finally {
    currentUser = null;
    setComposerMessage("");
    renderAuthState();
  }
}

async function createPost() {
  if (!currentUser) {
    emailInput.focus();
    return;
  }

  const text = dayText.value.trim();

  if (!text) {
    dayText.focus();
    return;
  }

  try {
    const { error } = await supabase.from("posts").insert({
      user_id: currentUser.id,
      mood: selectedMood,
      text,
    });

    if (error) {
      throw error;
    }

    dayText.value = "";
    setComposerMessage("");
    await loadPosts();
  } catch (error) {
    setMessage(error.message || "Could not publish your post.", true);
  }
}

async function toggleLike(postId) {
  if (!currentUser) {
    emailInput.focus();
    return;
  }

  try {
    const post = posts.find((item) => item.id === postId);
    const query = post?.likedByMe
      ? supabase.from("likes").delete().eq("post_id", postId).eq("user_id", currentUser.id)
      : supabase.from("likes").insert({ post_id: postId, user_id: currentUser.id });
    const { error } = await query;

    if (error) {
      throw error;
    }

    await loadPosts();
  } catch (error) {
    setMessage(error.message || "Could not update the like.", true);
  }
}

function renderPosts() {
  feed.innerHTML = "";
  postCount.textContent = posts.length === 1 ? "1 post" : `${posts.length} posts`;

  if (posts.length === 0) {
    const emptyState = document.createElement("p");
    emptyState.className = "empty-state";
    emptyState.textContent = "No posts yet.";
    feed.append(emptyState);
    return;
  }

  posts.forEach((post) => {
    const card = document.createElement("article");
    card.className = "post-card";

    const mood = document.createElement("div");
    mood.className = "post-mood";
    mood.textContent = post.mood;

    const body = document.createElement("div");
    body.className = "post-body";

    const meta = document.createElement("div");
    meta.className = "post-meta";

    const author = document.createElement("strong");
    author.className = "post-author";
    author.textContent = `@${post.username}`;

    const time = document.createElement("time");
    time.dateTime = post.createdAt;
    time.textContent = formatTimestamp(post.createdAt);

    const text = document.createElement("p");
    text.className = "post-text";
    text.textContent = post.text;

    const likeButton = document.createElement("button");
    likeButton.className = "like-button";
    likeButton.classList.toggle("liked", Boolean(post.likedByMe));
    likeButton.type = "button";
    likeButton.disabled = !currentUser;
    likeButton.textContent = `${post.likedByMe ? "Liked" : "Like"} ${post.likes}`;
    likeButton.setAttribute("aria-label", `${post.likedByMe ? "Unlike" : "Like"} post by ${post.username}`);
    likeButton.addEventListener("click", () => toggleLike(post.id));

    meta.append(author, time);
    body.append(meta, text, likeButton);
    card.append(mood, body);
    feed.append(card);
  });
}

loginMode.addEventListener("click", () => setAuthMode("login"));
signupMode.addEventListener("click", () => setAuthMode("signup"));
authForm.addEventListener("submit", submitAuth);
logoutButton.addEventListener("click", logout);
postButton.addEventListener("click", createPost);

moodButtons.forEach((button) => {
  button.addEventListener("click", () => {
    updateMoodSelection(button.dataset.mood);
  });
});

dayText.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    createPost();
  }
});

setAuthMode("login");
renderAuthState();
loadSession();
loadPosts();
setInterval(loadPosts, 30000);
