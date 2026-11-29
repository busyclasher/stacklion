import type { Question } from '../game/types';

/**
 * Bump BANK_VERSION whenever a question is added, removed or changes meaning.
 * Daily selection is seeded with it, and active dailies freeze it.
 * Never change a published question's meaning in place: add a new ID instead.
 */
export const BANK_VERSION = 1;

/**
 * Snippets with `expectedOutput` are executed by src/content/questions.test.ts
 * (node for JavaScript, python3 for Python). Their stdout, with whitespace removed,
 * must equal expectedOutput with whitespace removed.
 */
export type BankQuestion = Question & { expectedOutput?: string };

export const QUESTIONS: BankQuestion[] = [
  // ───────────────────────────── EASY ─────────────────────────────
  {
    id: 'e-cx-binary-search',
    topic: 'complexity',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt:
      'Binary search on a sorted array of n elements. How does the worst-case number of comparisons grow?',
    choices: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answerIndex: 1,
    explanation:
      'Each comparison discards half of the remaining range, so after k steps about n / 2ᵏ elements are left. The search ends when that reaches 1, at k ≈ log₂ n.',
    takeaway: 'Halving the search space on every step gives logarithmic time.',
  },
  {
    id: 'e-ds-balanced-brackets',
    topic: 'data-structures',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt:
      'You check whether the brackets in a string like "([]{})" are balanced, scanning left to right once. Which structure should hold the unmatched opening brackets?',
    choices: ['Queue (FIFO)', 'Stack (LIFO)', 'Min-heap', 'Hash set'],
    answerIndex: 1,
    explanation:
      'A closing bracket must match the most recent unmatched opening bracket. Last-in, first-out access is exactly what a stack gives. The string is balanced if every closing bracket matches the top of the stack and the stack is empty at the end.',
    takeaway: 'Nested structure ("most recent first") points to a stack.',
  },
  {
    id: 'e-ct-js-push-return',
    topic: 'code-trace',
    difficulty: 'easy',
    timeLimitSec: 45,
    format: 'typed',
    normalize: 'integer',
    prompt: 'What does this JavaScript print?',
    code: {
      lang: 'javascript',
      source: `const a = [3, 1, 2];
const n = a.push(5);
console.log(n);`,
    },
    canonical: '4',
    accept: ['4'],
    placeholder: 'e.g. 7',
    expectedOutput: '4',
    explanation:
      'Array.prototype.push returns the array’s new length, not the pushed element or the array. After pushing 5, the array is [3, 1, 2, 5], so n is 4.',
    takeaway: 'Know what built-in methods return. push gives back the new length, pop gives back the removed element.',
  },
  {
    id: 'e-cx-pair-loops',
    topic: 'complexity',
    difficulty: 'easy',
    timeLimitSec: 50,
    format: 'typed',
    normalize: 'complexity',
    prompt: 'Time complexity of count_pairs in terms of n = len(nums)? Answer in Big-O, e.g. O(n).',
    code: {
      lang: 'python',
      source: `def count_pairs(nums):
    count = 0
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            count += 1
    return count`,
    },
    canonical: 'O(n^2)',
    accept: ['O(n^2)', 'O(n²)', 'O(n*n)', 'O(n**2)', 'O(n·n)', 'O(n^{2})'],
    placeholder: 'O(...)',
    explanation:
      'The inner loop runs n−1, n−2, …, 0 times, for a total of n(n−1)/2 iterations. Dropping the constant ½ and the lower-order term leaves O(n²).',
    takeaway: 'A triangular double loop (j starts after i) is still quadratic. It only halves the constant.',
  },
  {
    id: 'e-ds-hash-membership',
    topic: 'data-structures',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt:
      'A hash set uses a good hash function and resizes to keep its load factor bounded. What is the expected average time to check whether a value is present?',
    choices: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answerIndex: 0,
    explanation:
      'With a bounded load factor, the expected number of entries per bucket is constant, so a lookup inspects O(1) entries on average. The worst case (every key colliding) is O(n), but the question asks for the expected average.',
    takeaway: 'Always say which case you mean: hash lookups are O(1) expected, O(n) worst.',
  },
  {
    id: 'e-ct-py-slice',
    topic: 'code-trace',
    difficulty: 'easy',
    timeLimitSec: 45,
    format: 'typed',
    normalize: 'list',
    prompt: 'What does this Python print? Write the list as Python shows it.',
    code: {
      lang: 'python',
      source: `nums = [10, 20, 30, 40, 50]
print(nums[1:4])`,
    },
    canonical: '[20, 30, 40]',
    accept: ['[20, 30, 40]'],
    placeholder: '[...]',
    expectedOutput: '[20, 30, 40]',
    explanation:
      'A slice [start:stop] includes start and excludes stop, so you get indices 1, 2 and 3: [20, 30, 40].',
    takeaway: 'Half-open ranges [start, stop) contain stop − start elements.',
  },
  {
    id: 'e-pt-two-sum',
    topic: 'patterns',
    difficulty: 'easy',
    timeLimitSec: 45,
    format: 'choice',
    prompt:
      'Given an unsorted integer array and a target, return the indices of two numbers that add up to the target. Which approach runs in O(n) expected time?',
    choices: [
      'Sort a copy, then binary-search for each complement',
      'One pass with a hash map from value to index',
      'Check every pair with nested loops',
      'Move two pointers inward from both ends of the unsorted array',
    ],
    answerIndex: 1,
    explanation:
      'For each x, look up target − x in a map of values already seen (expected O(1)), then insert x. That is one pass in O(n) expected time. Sorting costs O(n log n). Nested loops are O(n²). Two pointers only work on sorted input.',
    takeaway: '"Have I seen the complement before?" is a hash-map question.',
  },
  {
    id: 'e-bh-off-by-one',
    topic: 'bug-hunt',
    difficulty: 'easy',
    timeLimitSec: 45,
    format: 'choice',
    prompt: 'What does sum([1, 2, 3]) return?',
    code: {
      lang: 'javascript',
      source: `function sum(arr) {
  let total = 0;
  for (let i = 0; i <= arr.length; i++) {
    total += arr[i];
  }
  return total;
}
console.log(sum([1, 2, 3]));`,
    },
    choices: ['6', 'NaN', 'undefined', 'It throws a RangeError'],
    answerIndex: 1,
    expectedOutput: 'NaN',
    explanation:
      'The condition i <= arr.length runs one extra iteration with i = 3. arr[3] is undefined (JavaScript does not throw on out-of-bounds reads), and 6 + undefined is NaN. The fix is i < arr.length.',
    takeaway: 'Loop over indices with i < length. Out-of-bounds reads in JS fail silently.',
  },
  {
    id: 'e-ec-empty-max',
    topic: 'edge-cases',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt: 'Which input makes largest raise an exception?',
    code: {
      lang: 'python',
      source: `def largest(nums):
    best = nums[0]
    for x in nums[1:]:
        if x > best:
            best = x
    return best`,
    },
    choices: ['[-5, -2, -9]', '[7]', '[]', '[3, 3, 3]'],
    answerIndex: 2,
    explanation:
      'nums[0] on an empty list raises IndexError. The other inputs are handled correctly: all negatives work because best starts from a real element (not 0), a single element skips the loop, and ties keep the first value.',
    takeaway: 'Test empty, single-element, all-negative and all-equal inputs as a habit.',
  },
  {
    id: 'e-ds-bfs-frontier',
    topic: 'data-structures',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt:
      'Breadth-first search visits a graph level by level from the start node. Which structure should hold the frontier?',
    choices: ['Queue (FIFO)', 'Stack (LIFO)', 'Max-heap keyed by node ID', 'Sorted array of visited nodes'],
    answerIndex: 0,
    explanation:
      'A FIFO queue processes nodes in the order they were discovered, so every node at distance d is handled before any node at distance d + 1. Swapping in a stack turns the traversal into depth-first search.',
    takeaway: 'BFS needs a queue and DFS needs a stack (or recursion). In unweighted graphs, BFS finds shortest paths.',
  },
  {
    id: 'e-ct-js-concat-order',
    topic: 'code-trace',
    difficulty: 'easy',
    timeLimitSec: 45,
    format: 'typed',
    normalize: 'token',
    prompt: 'What does this JavaScript print?',
    code: { lang: 'javascript', source: `console.log(1 + "2" + 3);` },
    canonical: '123',
    accept: ['123'],
    placeholder: 'output',
    expectedOutput: '123',
    explanation:
      '+ is evaluated left to right. 1 + "2" is string concatenation, giving "12", and "12" + 3 gives "123". Compare 1 + 2 + "3", which gives "33".',
    takeaway: 'Once one operand of + is a string, JavaScript concatenates.',
  },
  {
    id: 'e-cx-linked-list-index',
    topic: 'complexity',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt:
      'You have a singly linked list of length n and only a reference to its head. Worst-case time to reach the k-th node?',
    choices: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answerIndex: 2,
    explanation:
      'Nodes are not contiguous in memory, so you must follow k next-pointers from the head. In the worst case k is close to n, so it is O(n). Arrays, by contrast, compute the address directly in O(1).',
    takeaway: 'Linked lists trade O(1) random access for O(1) insertion at a known node.',
  },
  {
    id: 'e-ct-py-dict-get',
    topic: 'code-trace',
    difficulty: 'easy',
    timeLimitSec: 45,
    format: 'typed',
    normalize: 'integer',
    prompt: 'What does this Python print?',
    code: {
      lang: 'python',
      source: `counts = {"a": 2}
counts["b"] = counts.get("b", 0) + 1
counts["a"] = counts.get("a", 0) + 1
print(counts["a"] + counts["b"])`,
    },
    canonical: '4',
    accept: ['4'],
    placeholder: 'e.g. 7',
    expectedOutput: '4',
    explanation:
      'get returns the default (0) for the missing key "b", so counts["b"] becomes 1. "a" exists, so it goes from 2 to 3. 3 + 1 = 4.',
    takeaway: 'dict.get(key, default) is the standard way to count without a KeyError.',
  },
  {
    id: 'e-ds-bst-inorder',
    topic: 'data-structures',
    difficulty: 'easy',
    timeLimitSec: 40,
    format: 'choice',
    prompt: 'Which traversal of a binary search tree visits its keys in ascending order?',
    choices: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
    answerIndex: 1,
    explanation:
      'In-order visits the left subtree, then the node, then the right subtree. In a BST, every key on the left is smaller and every key on the right is larger, so this produces sorted order.',
    takeaway: '"Validate a BST" and "k-th smallest in a BST" are both in-order traversals.',
  },

  // ──────────────────────────── MEDIUM ────────────────────────────
  {
    id: 'm-cx-sort-lower-bound',
    topic: 'complexity',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'What is the lower bound on the worst-case number of comparisons for any comparison-based sort of n distinct items?',
    choices: ['Ω(n)', 'Ω(n log n)', 'Ω(n²)', 'Ω(log n)'],
    answerIndex: 1,
    explanation:
      'A comparison sort is a binary decision tree that must tell all n! orderings apart, so its height is at least log₂(n!), which is Θ(n log n). Counting and radix sort get around this by not comparing elements.',
    takeaway: 'Beating n log n requires exploiting key structure, such as a bounded integer range.',
  },
  {
    id: 'm-pt-longest-unique-substring',
    topic: 'patterns',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'Find the length of the longest substring without repeating characters in O(n) time, where n is the string length. Which technique fits?',
    choices: [
      'Sliding window with a map of last-seen indices',
      'Sort the characters, then scan once',
      'Dynamic programming over all O(n²) substrings',
      'Binary search on the length with an O(n²) check',
    ],
    answerIndex: 0,
    explanation:
      'Grow the window to the right. When a character repeats inside the window, jump the left edge to just past its previous index. Each index enters and leaves the window at most once, so the scan is O(n). Sorting destroys the order of the substrings, and the other options are O(n²) or worse.',
    takeaway: '"Longest or shortest contiguous run with a constraint" usually means a sliding window.',
  },
  {
    id: 'm-ct-js-var-closure',
    topic: 'code-trace',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt: 'What does this JavaScript print?',
    code: {
      lang: 'javascript',
      source: `const fns = [];
for (var i = 0; i < 3; i++) {
  fns.push(() => i);
}
console.log(fns.map(f => f()));`,
    },
    choices: ['[0, 1, 2]', '[3, 3, 3]', '[undefined, undefined, undefined]', '[2, 2, 2]'],
    answerIndex: 1,
    expectedOutput: '[3, 3, 3]',
    explanation:
      'var is function-scoped, so all three arrow functions close over the same i. They run after the loop ends, when i is 3. With let, each iteration gets its own binding and the result is [0, 1, 2].',
    takeaway: 'Closures capture variables, not values. Use let in loops.',
  },
  {
    id: 'm-cx-build-heap',
    topic: 'complexity',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'You build a binary heap from an unsorted array of n items with bottom-up heapify (sift-down from the last parent to the root). How long does it take?',
    choices: ['O(n)', 'O(n log n)', 'O(log n)', 'O(n²)'],
    answerIndex: 0,
    explanation:
      'Most nodes sit near the bottom and sift down only a few levels. About n/2ʰ⁺¹ nodes have height h, and Σ h·n/2ʰ⁺¹ is O(n). Inserting the items one at a time would cost O(n log n).',
    takeaway: 'heapq.heapify is linear. Use it instead of n pushes.',
  },
  {
    id: 'm-ds-lru-cache',
    topic: 'data-structures',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt: 'An LRU cache needs O(1) get and O(1) put, including eviction. Which combination is standard?',
    choices: [
      'Hash map + doubly linked list',
      'A balanced binary search tree alone',
      'Min-heap keyed by last access time + array',
      'Sorted array + binary search',
    ],
    answerIndex: 0,
    explanation:
      'The map finds a key’s node in O(1). The doubly linked list keeps recency order and can unlink or move a node to the front in O(1), and the least recently used item is at the tail. A heap needs O(log n) per update, and a sorted array needs O(n) inserts.',
    takeaway: 'O(1) lookup plus O(1) reordering means a hash map pointing into a linked list.',
  },
  {
    id: 'm-bh-lower-bound-loop',
    topic: 'bug-hunt',
    difficulty: 'medium',
    timeLimitSec: 60,
    format: 'choice',
    prompt: 'This should return the first index i where a[i] >= target (a is sorted). What goes wrong?',
    code: {
      lang: 'python',
      source: `def lower_bound(a, target):
    lo, hi = 0, len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < target:
            lo = mid
        else:
            hi = mid
    return lo`,
    },
    choices: [
      'It can loop forever: when hi == lo + 1, lo = mid makes no progress',
      'It returns an index one too large',
      'It raises IndexError when target exceeds every element',
      'Nothing, it is correct',
    ],
    answerIndex: 0,
    explanation:
      'Trace a = [1], target = 5: lo = 0, hi = 1, mid = 0, a[0] < 5, so lo = 0 again, forever. Because mid rounds down, it can equal lo, so the range must shrink with lo = mid + 1. mid is always below hi ≤ len(a), so there is no IndexError.',
    takeaway: 'Check that every branch of a binary search strictly shrinks [lo, hi).',
  },
  {
    id: 'm-ct-py-mutable-default',
    topic: 'code-trace',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt: 'What does this Python print?',
    code: {
      lang: 'python',
      source: `def add(item, bucket=[]):
    bucket.append(item)
    return bucket

add(1)
print(add(2))`,
    },
    choices: ['[2]', '[1, 2]', '[2, 1]', 'TypeError'],
    answerIndex: 1,
    expectedOutput: '[1, 2]',
    explanation:
      'Default values are evaluated once, when the function is defined, so every call shares the same list. The first call leaves [1] in it, and the second appends 2. The usual fix is bucket=None, then bucket = [] inside the function.',
    takeaway: 'Never use a mutable object as a default argument in Python.',
  },
  {
    id: 'm-cx-amortized-append',
    topic: 'complexity',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'A dynamic array doubles its capacity whenever it is full. What is the amortized cost per append over a long sequence of appends?',
    choices: ['O(1)', 'O(log n)', 'O(n)', 'O(√n)'],
    answerIndex: 0,
    explanation:
      'A resize copies all k elements, but resizes happen at sizes 1, 2, 4, …, n, so the total copying is under 2n. Spread over n appends, that is O(1) each. A single append can still cost O(n) in the worst case.',
    takeaway: 'Geometric growth gives O(1) amortized. Growing by a fixed amount gives O(n).',
  },
  {
    id: 'm-pt-course-schedule',
    topic: 'patterns',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'Given prerequisite pairs (a requires b), output an order to take all courses, or report that none exists. Which technique?',
    choices: [
      'Topological sort (Kahn’s algorithm or DFS with cycle detection)',
      'Dijkstra’s shortest path',
      'Union-find alone',
      'Binary search over course IDs',
    ],
    answerIndex: 0,
    explanation:
      'Prerequisites form a directed graph, and a valid order is a topological order. One exists exactly when the graph has no directed cycle, which Kahn’s algorithm detects when it cannot process every node. Union-find tracks connectivity but ignores edge direction.',
    takeaway: 'Dependencies plus ordering means a topological sort on a DAG.',
  },
  {
    id: 'm-ct-js-default-sort',
    topic: 'code-trace',
    difficulty: 'medium',
    timeLimitSec: 60,
    format: 'typed',
    normalize: 'list',
    prompt: 'What does this JavaScript print? Write the array, e.g. [1, 2].',
    code: { lang: 'javascript', source: `console.log([10, 9, 1, 2].sort());` },
    canonical: '[1, 10, 2, 9]',
    accept: ['[1, 10, 2, 9]'],
    placeholder: '[...]',
    expectedOutput: '[1, 10, 2, 9]',
    explanation:
      'With no comparator, Array.prototype.sort converts elements to strings and compares them in UTF-16 order: "1" < "10" < "2" < "9". For numeric order, use .sort((a, b) => a - b).',
    takeaway: 'Always pass a comparator when sorting numbers in JavaScript.',
  },
  {
    id: 'm-cx-memo-fib',
    topic: 'complexity',
    difficulty: 'medium',
    timeLimitSec: 60,
    format: 'typed',
    normalize: 'complexity',
    prompt:
      'Time complexity of the first call fib(n) with an empty cache? Treat each addition as O(1). Answer in Big-O.',
    code: {
      lang: 'python',
      source: `from functools import cache

@cache
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)`,
    },
    canonical: 'O(n)',
    accept: ['O(n)'],
    placeholder: 'O(...)',
    explanation:
      'Each value fib(0) … fib(n) is computed once and then served from the cache. Each computation does O(1) work besides the two cached calls, so the total is O(n). Without @cache it is exponential, Θ(φⁿ).',
    takeaway: 'Memoized time ≈ (number of distinct states) × (work per state).',
  },
  {
    id: 'm-ec-floor-division',
    topic: 'edge-cases',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'typed',
    normalize: 'integer',
    prompt: 'What does this Python print?',
    code: { lang: 'python', source: `print(-7 // 2)` },
    canonical: '-4',
    accept: ['-4'],
    placeholder: 'e.g. 7',
    expectedOutput: '-4',
    explanation:
      'Python’s // is floor division, which rounds toward negative infinity: −3.5 floors to −4. C, Java and JavaScript’s Math.trunc round toward zero and give −3. Midpoint and bucket calculations with negative numbers depend on this.',
    takeaway: 'Know whether your language floors or truncates integer division.',
  },
  {
    id: 'm-ds-trie-prefix',
    topic: 'data-structures',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'For autocomplete, you must find every stored word that starts with a prefix of length p. Which structure reaches the prefix in O(p) time, regardless of how many words are stored?',
    choices: ['Trie (prefix tree)', 'Hash set of the words', 'Min-heap of the words', 'Unsorted array of the words'],
    answerIndex: 0,
    explanation:
      'A trie follows one edge per character, so finding the prefix takes O(p) steps, and the matching words are exactly the subtree below that node. A hash set of whole words cannot list prefix matches without scanning everything.',
    takeaway: 'Prefix queries over many strings point to a trie.',
  },
  {
    id: 'm-bh-splice-in-loop',
    topic: 'bug-hunt',
    difficulty: 'medium',
    timeLimitSec: 60,
    format: 'typed',
    normalize: 'list',
    prompt: 'This loop is meant to remove every 2. What does it actually print? Write the array, e.g. [1, 2].',
    code: {
      lang: 'javascript',
      source: `const nums = [1, 2, 2, 3];
for (let i = 0; i < nums.length; i++) {
  if (nums[i] === 2) nums.splice(i, 1);
}
console.log(nums);`,
    },
    canonical: '[1, 2, 3]',
    accept: ['[1, 2, 3]'],
    placeholder: '[...]',
    expectedOutput: '[1, 2, 3]',
    explanation:
      'At i = 1, splice removes a 2 and shifts the second 2 into index 1, then i++ moves past it to index 2. One 2 is skipped. Iterate backwards, or use nums.filter(x => x !== 2).',
    takeaway: 'Removing items while iterating forward skips elements. Go backwards or build a new array.',
  },
  {
    id: 'm-pt-next-warmer-day',
    topic: 'patterns',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'For each day’s temperature, find how many days you must wait for a warmer day (0 if none). Which approach is O(n)?',
    choices: [
      'Monotonic stack of indices with decreasing temperatures',
      'Min-heap of all temperatures',
      'Sort the temperatures with their indices',
      'Prefix sums of the temperatures',
    ],
    answerIndex: 0,
    explanation:
      'Scan left to right. While today is warmer than the day on top of the stack, pop that day and record today − index. Then push today. Each index is pushed and popped at most once, so the scan is O(n).',
    takeaway: '"Next greater or smaller element" means a monotonic stack.',
  },
  {
    id: 'm-cx-merge-sort-recurrence',
    topic: 'complexity',
    difficulty: 'medium',
    timeLimitSec: 60,
    format: 'typed',
    normalize: 'complexity',
    prompt: 'Solve T(n) = 2·T(n/2) + O(n), with T(1) = O(1). Answer in Big-O.',
    canonical: 'O(n log n)',
    accept: ['O(n log n)', 'O(n log(n))', 'O(n*log n)', 'O(n*log(n))', 'O(n·log n)', 'O(n lg n)', 'O(n log2 n)'],
    placeholder: 'O(...)',
    explanation:
      'There are log₂ n levels of recursion, and each level does O(n) total work (2ᵏ subproblems of size n/2ᵏ). By the master theorem, a = 2, b = 2 and f(n) = Θ(n) = Θ(n^(log_b a)), which gives Θ(n log n). This is merge sort.',
    takeaway: 'Equal split and linear combine gives n log n.',
  },
  {
    id: 'm-pt-negative-edges',
    topic: 'patterns',
    difficulty: 'medium',
    timeLimitSec: 55,
    format: 'choice',
    prompt:
      'You need single-source shortest paths in a directed graph with some negative edge weights and no negative cycles. Which algorithm is correct?',
    choices: ['Bellman–Ford', 'Dijkstra’s algorithm', 'Breadth-first search', 'Prim’s algorithm'],
    answerIndex: 0,
    explanation:
      'Bellman–Ford relaxes every edge V − 1 times, in O(V·E), and stays correct with negative weights. It can also detect negative cycles. Dijkstra assumes a finalized node can never improve, which a negative edge can break. BFS ignores weights, and Prim builds spanning trees, not paths.',
    takeaway: 'Negative weights rule out Dijkstra.',
  },

  // ───────────────────────────── HARD ─────────────────────────────
  {
    id: 'h-cx-dijkstra-heap',
    topic: 'complexity',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt:
      'Dijkstra’s algorithm with a binary heap on a connected graph with V vertices, E edges and non-negative weights. What is the running time?',
    choices: ['O(V + E)', 'O((V + E) log V)', 'O(V · E)', 'O(V² · E)'],
    answerIndex: 1,
    explanation:
      'Each vertex is popped once and each edge can trigger a push or decrease-key, and every heap operation is O(log V). That gives O((V + E) log V), usually written O(E log V) for connected graphs. With lazy deletion the heap can hold O(E) entries, but log E ≤ 2 log V, so the bound is the same.',
    takeaway: 'Heap-based graph algorithms: count the heap operations, then multiply by log V.',
  },
  {
    id: 'h-cx-three-way-recurrence',
    topic: 'complexity',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt: 'Solve T(n) = 3·T(n/2) + O(n), with T(1) = O(1).',
    choices: ['O(n log n)', 'O(n^(log₂ 3)) ≈ O(n^1.585)', 'O(n²)', 'O(3ⁿ)'],
    answerIndex: 1,
    explanation:
      'Here a = 3, b = 2 and n^(log₂ 3) ≈ n^1.585, which grows faster than f(n) = n. By case 1 of the master theorem, the leaves dominate: T(n) = Θ(n^(log₂ 3)). This is Karatsuba multiplication.',
    takeaway: 'Compare f(n) with n^(log_b a) and the larger one wins.',
  },
  {
    id: 'h-pt-coin-greedy',
    topic: 'patterns',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt:
      'Coins [1, 3, 4] and amount 6. A greedy algorithm always takes the largest coin that fits. How many coins does greedy use, and what is the true minimum?',
    choices: ['Greedy 3, minimum 2', 'Greedy 2, minimum 2', 'Greedy 3, minimum 3', 'Greedy 4, minimum 2'],
    answerIndex: 0,
    explanation:
      'Greedy takes 4 + 1 + 1, which is 3 coins, but 3 + 3 uses only 2. Greedy is only safe for some coin systems. In general, use DP: dp[a] = 1 + min(dp[a − c]) over coins c ≤ a, which is O(amount × coins).',
    takeaway: 'Disprove greedy with a small counterexample, then use DP.',
  },
  {
    id: 'h-ct-py-generator',
    topic: 'code-trace',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'typed',
    normalize: 'integer',
    prompt: 'What does this Python print?',
    code: {
      lang: 'python',
      source: `def gen():
    for i in range(3):
        yield i * i

g = gen()
next(g)
print(sum(g))`,
    },
    canonical: '5',
    accept: ['5'],
    placeholder: 'e.g. 7',
    expectedOutput: '5',
    explanation:
      'The generator yields 0, 1 and 4. next(g) consumes the 0, and sum(g) consumes what remains: 1 + 4 = 5. Generators are single-pass, so a second sum(g) would return 0.',
    takeaway: 'Iterators and generators are consumed as you read them. Track how far they have gone.',
  },
  {
    id: 'h-bh-knapsack-direction',
    topic: 'bug-hunt',
    difficulty: 'hard',
    timeLimitSec: 90,
    format: 'typed',
    normalize: 'integer',
    prompt:
      'This is meant to solve 0/1 knapsack, where each item can be used at most once. What does knapsack([2], [3], 4) return?',
    code: {
      lang: 'python',
      source: `def knapsack(weights, values, cap):
    dp = [0] * (cap + 1)
    for w, v in zip(weights, values):
        for c in range(w, cap + 1):
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[cap]

print(knapsack([2], [3], 4))`,
    },
    canonical: '6',
    accept: ['6'],
    placeholder: 'e.g. 7',
    expectedOutput: '6',
    explanation:
      'The capacity loop runs upwards, so dp[c − w] may already include the current item. dp[2] = 3, then dp[4] = dp[2] + 3 = 6, which uses the single item twice. That is unbounded knapsack. For 0/1, loop c from cap down to w, which gives 3.',
    takeaway: 'In 1-D knapsack, iterate capacity downwards for 0/1 and upwards for unbounded.',
  },
  {
    id: 'h-ds-union-find',
    topic: 'data-structures',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt:
      'Union-find uses both path compression and union by rank. What is the amortized cost per operation over a long sequence of operations on n elements?',
    choices: ['O(α(n)), inverse Ackermann', 'O(log n)', 'O(√n)', 'O(n)'],
    answerIndex: 0,
    explanation:
      'Tarjan showed the amortized bound is O(α(n)), where α grows so slowly that it is at most 4 for any practical n. Either optimization alone gives O(log n) amortized.',
    takeaway: 'Union-find with both optimizations is effectively constant per operation.',
  },
  {
    id: 'h-ec-quickselect-sorted',
    topic: 'edge-cases',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt:
      'Quickselect always uses the first element as its pivot. The input is already sorted ascending, and you ask for the maximum (k = n). What is the running time?',
    choices: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
    answerIndex: 2,
    explanation:
      'Every pivot is the smallest remaining element, so each partition removes only the pivot and recurses on n − 1 elements. That gives n + (n−1) + … = Θ(n²). A random pivot (or median-of-medians) restores O(n) expected (or worst-case) time.',
    takeaway: 'A fixed pivot on sorted input is the classic worst case. Randomize.',
  },
  {
    id: 'h-ct-js-event-loop',
    topic: 'code-trace',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt: 'In what order are the letters printed?',
    code: {
      lang: 'javascript',
      source: `console.log('A');
setTimeout(() => console.log('B'), 0);
Promise.resolve().then(() => console.log('C'));
console.log('D');`,
    },
    choices: ['A D C B', 'A D B C', 'A B C D', 'A C D B'],
    answerIndex: 0,
    expectedOutput: 'A\nD\nC\nB',
    explanation:
      'The synchronous code runs first: A, D. Then the microtask queue (promise callbacks) is drained: C. Only then does the event loop take the next macrotask (the timer): B.',
    takeaway: 'Order: synchronous code, then microtasks (promises), then macrotasks (timers, I/O).',
  },
  {
    id: 'h-pt-ship-capacity',
    topic: 'patterns',
    difficulty: 'hard',
    timeLimitSec: 80,
    format: 'choice',
    prompt:
      'Packages must ship in their given order within D days, and each day’s load cannot exceed the ship’s capacity. Find the minimum capacity. n ≤ 5·10⁴ and each weight ≤ 500. Which approach is efficient?',
    choices: [
      'Binary search on capacity, with a greedy O(n) check of whether D days suffice',
      'Sort weights descending and pack each day greedily',
      'BFS over (package index, day) states',
      'Try every capacity from max(weight) upward with an O(n²) check',
    ],
    answerIndex: 0,
    explanation:
      'Feasibility is monotonic: if capacity C works, every C′ > C works. So binary search over [max(w), sum(w)], checking each candidate by filling days greedily in order. That is O(n log(sum w)). Sorting breaks the required order.',
    takeaway: '"Minimize the maximum" with a monotonic yes/no check means binary search on the answer.',
  },
  {
    id: 'h-ds-kth-largest-stream',
    topic: 'data-structures',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt:
      'Numbers arrive in a stream of length n. After each one, report the k-th largest seen so far, where k ≪ n. Which structure gives the best per-insert cost?',
    choices: [
      'Min-heap holding the k largest, O(log k) per insert',
      'Max-heap of everything, popping k items each time, O(k log n)',
      'Sorted array of the k largest, O(log k) per insert',
      'Hash set of everything, O(1) per insert',
    ],
    answerIndex: 0,
    explanation:
      'Keep the k largest in a min-heap, whose root is the answer. A new value bigger than the root replaces it in O(log k). In a sorted array, binary search finds the slot in O(log k) but the insert shifts up to k elements, so it is O(k). A hash set has no order.',
    takeaway: 'For the top-k largest, keep a min-heap of size k (and the reverse for smallest).',
  },
  {
    id: 'h-ec-recursion-depth',
    topic: 'edge-cases',
    difficulty: 'hard',
    timeLimitSec: 75,
    format: 'choice',
    prompt:
      'In CPython with default settings, you run a recursive DFS on a path graph of 100,000 nodes (a single chain). What happens?',
    choices: [
      'RecursionError: maximum recursion depth exceeded',
      'It finishes normally in O(n)',
      'It loops forever',
      'It returns a partial result silently',
    ],
    answerIndex: 0,
    explanation:
      'CPython’s default recursion limit is 1,000 frames (see sys.getrecursionlimit()). A chain needs one frame per node, so it fails long before 100,000. Use an explicit stack, or iterative BFS or DFS, for deep inputs.',
    takeaway: 'Recursion depth equals graph depth. Use an iterative stack on large or degenerate inputs.',
  },
  {
    id: 'h-cx-bitmask-subsets',
    topic: 'complexity',
    difficulty: 'hard',
    timeLimitSec: 90,
    format: 'typed',
    normalize: 'complexity',
    prompt: 'Time complexity of subsets in terms of n = len(nums)? Answer in Big-O.',
    code: {
      lang: 'python',
      source: `def subsets(nums):
    n = len(nums)
    out = []
    for mask in range(1 << n):
        out.append([nums[i] for i in range(n)
                    if mask >> i & 1])
    return out`,
    },
    canonical: 'O(n·2^n)',
    accept: ['O(n·2^n)', 'O(n*2^n)', 'O(n2^n)', 'O(2^n·n)', 'O(2^n*n)', 'O(n 2^n)', 'O(n·2ⁿ)', 'O(n2ⁿ)', 'O(n*2ⁿ)', 'O(2ⁿ·n)', 'O(2ⁿn)', 'O(n * 2**n)', 'O(n*2**n)'],
    placeholder: 'O(...)',
    explanation:
      'There are 2ⁿ masks, and for each one the comprehension tests all n bits. That is n·2ⁿ bit tests, and the output itself has Θ(n·2ⁿ) total size. (>> binds tighter than &, so the test is (mask >> i) & 1.)',
    takeaway: 'When the output is exponential, the output size is a lower bound on the time.',
  },
];

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id: string): BankQuestion {
  const q = byId.get(id);
  if (!q) throw new Error(`Unknown question ${id}`);
  return q;
}

export function hasQuestion(id: string): boolean {
  return byId.has(id);
}
