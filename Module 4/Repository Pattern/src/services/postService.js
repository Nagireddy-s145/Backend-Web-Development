
const postStore = require('../data/postStore');

const posts = new Map(
  postStore.posts.map(post => [post.id, { ...post }])
);

let nextId = Math.max(0, ...posts.keys()) + 1;

// Storage implementation is isolated here.
// For Prisma migration, replace Map operations and ID generation
// with database queries. Keep the five method contracts unchanged.

function findAll() {
  return Array.from(posts.values());
}

function findById(id) {
  return posts.get(Number(id)) || null;
}

function create(fields) {
  const post = {
    ...fields,
    id: nextId++,
  };

  posts.set(post.id, post);
  return post;
}

function update(id, patch) {
  const post = findById(id);

  if (!post) return null;

  const updatedPost = { ...post, ...patch };
  posts.set(Number(id), updatedPost);

  return updatedPost;
}

function remove(id) {
  return posts.delete(Number(id));
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove,
};
  