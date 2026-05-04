// Initialize Firebase (Compat)
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// DOM Elements
const boardList = document.getElementById('board-list');
const postForm = document.getElementById('post-form');
const postModal = document.getElementById('post-modal');
const detailModal = document.getElementById('detail-modal');
const commentForm = document.getElementById('comment-form');
const commentList = document.getElementById('comment-list');

let currentPostId = null;

// --- Board CRUD functions ---

// 1. Fetch Posts (Real-time)
function initBoard() {
    db.collection("posts").orderBy("createdAt", "desc")
        .onSnapshot((snapshot) => {
            boardList.innerHTML = '';
            let index = snapshot.size;
            snapshot.forEach(async (doc) => {
                const data = doc.data();
                const postId = doc.id;
                const date = data.createdAt ? data.createdAt.toDate().toLocaleDateString() : '...';
                
                // 댓글 수 가져오기
                const commentSnap = await db.collection("posts").doc(postId).collection("comments").get();
                const commentCount = commentSnap.size;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${index--}</td>
                    <td>
                        <a href="#" style="text-decoration:none; color:inherit;" onclick="viewPost('${postId}')">
                            ${data.title}
                            <span class="comment-count">[${commentCount}]</span>
                            <span class="like-badge" style="font-size: 0.75rem; color: #4488ff; margin-left: 8px;">
                                <i data-lucide="thumbs-up" size="12" style="display:inline-block; vertical-align:middle;"></i> ${data.likes || 0}
                            </span>
                        </a>
                    </td>
                    <td>${data.author}</td>
                    <td>${date}</td>
                `;
                boardList.appendChild(tr);
                lucide.createIcons();
            });
        });
}

// 2. Create / Update Post
postForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('post-id').value;
    const postData = {
        title: document.getElementById('post-title').value,
        author: document.getElementById('post-author').value,
        content: document.getElementById('post-content').value,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
        if (id) {
            // Update
            await db.collection("posts").doc(id).update(postData);
            alert('수정되었습니다.');
        } else {
            // Create
            postData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
            postData.likes = 0; 
            await db.collection("posts").add(postData);
            alert('등록되었습니다.');
        }
        closeModal();
        postForm.reset();
    } catch (error) {
        console.error("Error saving post: ", error);
        alert('데이터 저장 중 오류가 발생했습니다. 인터넷 연결 및 파이어베이스 설정을 확인하세요.');
    }
});

// 3. View Post
window.viewPost = async (id) => {
    currentPostId = id;
    const docSnap = await db.collection("posts").doc(id).get();
    if (docSnap.exists) {
        const data = docSnap.data();
        document.getElementById('view-title').innerText = data.title;
        document.getElementById('view-author').innerText = data.author;
        document.getElementById('view-date').innerText = data.createdAt ? data.createdAt.toDate().toLocaleString() : '';
        document.getElementById('view-content').innerText = data.content;
        document.getElementById('view-likes').innerText = data.likes || 0;
        
        detailModal.classList.add('active');
        loadComments(id);
    }
};

// 4. Update Post (Pre-fill)
window.editPost = async () => {
    const docSnap = await db.collection("posts").doc(currentPostId).get();
    if (docSnap.exists) {
        const data = docSnap.data();
        document.getElementById('post-id').value = currentPostId;
        document.getElementById('post-title').value = data.title;
        document.getElementById('post-author').value = data.author;
        document.getElementById('post-content').value = data.content;
        document.getElementById('modal-title').innerText = '게시글 수정';
        
        detailModal.classList.remove('active');
        postModal.classList.add('active');
    }
};

// 5. Delete Post
window.deletePost = async () => {
    if (confirm('정말 삭제하시겠습니까?')) {
        await db.collection("posts").doc(currentPostId).delete();
        alert('삭제되었습니다.');
        closeModal();
    }
};

// 6. Like Post
window.likePost = async () => {
    const votedPosts = JSON.parse(localStorage.getItem('votedPosts') || '{}');
    if (votedPosts[currentPostId]) {
        alert('이미 추천하셨습니다!');
        return;
    }

    try {
        await db.collection("posts").doc(currentPostId).update({
            likes: firebase.firestore.FieldValue.increment(1)
        });
        
        votedPosts[currentPostId] = true;
        localStorage.setItem('votedPosts', JSON.stringify(votedPosts));
        
        const likesSpan = document.getElementById('view-likes');
        likesSpan.innerText = parseInt(likesSpan.innerText) + 1;
        alert('추천되었습니다!');
    } catch (error) {
        console.error("Error liking post:", error);
    }
};

// --- Comment functions ---

async function loadComments(postId) {
    db.collection("posts").doc(postId).collection("comments").orderBy("createdAt", "asc")
        .onSnapshot((snapshot) => {
            commentList.innerHTML = '';
            snapshot.forEach((doc) => {
                const data = doc.data();
                const date = data.createdAt ? data.createdAt.toDate().toLocaleString() : '';
                const div = document.createElement('div');
                div.className = 'comment-item';
                div.innerHTML = `
                    <div class="comment-header">
                        <span class="comment-author">${data.author}</span>
                        <span>${date}</span>
                    </div>
                    <div class="comment-text">${data.content}</div>
                `;
                commentList.appendChild(div);
            });
        });
}

commentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const author = document.getElementById('comment-author').value;
    const content = document.getElementById('comment-text').value;

    await db.collection("posts").doc(currentPostId).collection("comments").add({
        author,
        content,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    commentForm.reset();
});

// Modal helpers
window.openWriteModal = () => {
    document.getElementById('post-id').value = '';
    document.getElementById('modal-title').innerText = '게시글 작성';
    postForm.reset();
    postModal.classList.add('active');
};

window.closeModal = () => {
    postModal.classList.remove('active');
    detailModal.classList.remove('active');
};

// ESC Key to close modals
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeModal();
    }
});

// Initial Load
initBoard();
