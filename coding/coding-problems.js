/* ResumeHealth Coding — verified problem seed.
   These problems are genuinely distinct, manually authored and their JavaScript
   solutions are executed by the in-browser judge against the test cases below.
   This is the honest published set: the target of 5,000 is reached through the
   database/CMS pipeline (see supabase/schema.sql coding_* tables), never by
   duplicating or auto-generating filler questions. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const C = RH2.Coding = RH2.Coding || {};

  const PY = {
    hello: 'def hello_world():\n    return "Hello, World!"\n',
    add: 'def add(a, b):\n    return a + b\n',
    even: 'def is_even(n):\n    return n % 2 == 0\n',
    max3: 'def max3(a, b, c):\n    return max(a, b, c)\n',
    fact: 'def factorial(n):\n    r = 1\n    for i in range(2, n + 1):\n        r *= i\n    return r\n',
    fib: 'def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n',
    rev: 'def reverse_string(s):\n    return s[::-1]\n',
    vowels: 'def count_vowels(s):\n    return sum(1 for ch in s.lower() if ch in "aeiou")\n',
    pal: 'def is_palindrome(s):\n    t = "".join(ch.lower() for ch in s if ch.isalnum())\n    return t == t[::-1]\n',
    sum: 'def sum_array(a):\n    return sum(a)\n',
    lin: 'def linear_search(a, x):\n    for i, v in enumerate(a):\n        if v == x:\n            return i\n    return -1\n',
    bin: 'def binary_search(a, x):\n    lo, hi = 0, len(a) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if a[mid] == x:\n            return mid\n        if a[mid] < x:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\n',
    bubble: 'def bubble_sort(a):\n    b = list(a)\n    n = len(b)\n    for i in range(n):\n        for j in range(0, n - i - 1):\n            if b[j] > b[j + 1]:\n                b[j], b[j + 1] = b[j + 1], b[j]\n    return b\n',
    prime: 'def is_prime(n):\n    if n < 2:\n        return False\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return False\n        d += 1\n    return True\n',
    two: 'def two_sum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\n',
    fizz: 'def fizz_buzz(n):\n    out = []\n    for i in range(1, n + 1):\n        if i % 15 == 0:\n            out.append("FizzBuzz")\n        elif i % 3 == 0:\n            out.append("Fizz")\n        elif i % 5 == 0:\n            out.append("Buzz")\n        else:\n            out.append(str(i))\n    return out\n'
  };

  const P = o => Object.assign({
    verified: true, version: 1, languages: ['javascript', 'python'],
    starter: '/* Write your solution here. The judge calls the function below. */\n',
    hints: [], editorial: [], tests: [], tags: []
  }, o);

  C.PROBLEMS = [
    P({
      id: 'rh-p-0001', fn: 'helloWorld', title: 'Hello, World!', topic: 'Basic programming', difficulty: 'Beginner',
      tags: ['output', 'function'],
      description: 'Write a function named <code>helloWorld</code> that returns the exact string <code>"Hello, World!"</code>. This is the traditional first program in any language.',
      realWorld: 'A greeting endpoint or a health-check message that confirms a program is running correctly.',
      inputFmt: 'No input.', outputFmt: 'Return the string Hello, World!', constraints: 'None.',
      sample: { input: 'helloWorld()', output: '"Hello, World!"', explain: 'The function returns the required greeting.' },
      tests: [{ name: 'greeting', args: [], expected: 'Hello, World!' }, { name: 'type is string', args: [], expected: 'Hello, World!', hidden: true }],
      hints: ['Use the return keyword, not console.log.', 'The string must include the comma and exclamation mark.'],
      editorial: ['The smallest useful function returns a constant string.', 'Returning (rather than printing) makes the result testable by the judge.'],
      complexity: { time: 'O(1)', space: 'O(1)' },
      starter: 'function helloWorld() {\n  // return the greeting\n}\n',
      solutions: {
        javascript: 'function helloWorld() {\n  return "Hello, World!";\n}\n',
        python: PY.hello
      }
    }),
    P({
      id: 'rh-p-0002', fn: 'add', title: 'Add Two Numbers', topic: 'Operators', difficulty: 'Beginner',
      tags: ['arithmetic'],
      description: 'Write <code>add(a, b)</code>, which returns the sum of two numbers.',
      realWorld: 'Summing two prices, scores or quantities in a billing or analytics routine.',
      inputFmt: 'Two numbers a and b.', outputFmt: 'Their numeric sum.', constraints: '-10^9 ≤ a, b ≤ 10^9.',
      sample: { input: 'add(2, 3)', output: '5', explain: '2 + 3 = 5.' },
      tests: [{ name: 'positive', args: [2, 3], expected: 5 }, { name: 'negatives', args: [-4, 1], expected: -3 }, { name: 'zeros', args: [0, 0], expected: 0, hidden: true }, { name: 'large', args: [1000000000, 1000000000], expected: 2000000000, hidden: true }],
      hints: ['Use the + operator.', 'No loop is needed.'],
      editorial: ['Addition is a single expression.', 'The same idea extends to summing arrays with a loop or reduce.'],
      complexity: { time: 'O(1)', space: 'O(1)' },
      starter: 'function add(a, b) {\n  \n}\n',
      solutions: { javascript: 'function add(a, b) {\n  return a + b;\n}\n', python: PY.add }
    }),
    P({
      id: 'rh-p-0003', fn: 'isEven', title: 'Even or Odd', topic: 'Conditional statements', difficulty: 'Beginner',
      tags: ['modulo', 'boolean'],
      description: 'Write <code>isEven(n)</code>, which returns <code>true</code> when n is even and <code>false</code> when it is odd.',
      realWorld: 'Alternating row colours, pairing players, or checking divisibility by two.',
      inputFmt: 'An integer n.', outputFmt: 'Boolean.', constraints: '-10^9 ≤ n ≤ 10^9.',
      sample: { input: 'isEven(4)', output: 'true', explain: '4 leaves remainder 0 when divided by 2.' },
      tests: [{ name: 'even', args: [4], expected: true }, { name: 'odd', args: [7], expected: false }, { name: 'zero', args: [0], expected: true, hidden: true }, { name: 'negative even', args: [-2], expected: true, hidden: true }],
      hints: ['The modulo operator % gives the remainder.', 'n % 2 === 0 means even.'],
      editorial: ['Modulo 2 is the canonical parity test and works for negative numbers too.', 'Return the comparison directly instead of writing if/else.'],
      complexity: { time: 'O(1)', space: 'O(1)' },
      starter: 'function isEven(n) {\n  \n}\n',
      solutions: { javascript: 'function isEven(n) {\n  return n % 2 === 0;\n}\n', python: PY.even }
    }),
    P({
      id: 'rh-p-0004', fn: 'max3', title: 'Largest of Three', topic: 'Conditional statements', difficulty: 'Beginner',
      tags: ['comparison'],
      description: 'Write <code>max3(a, b, c)</code> returning the largest of three numbers without using <code>Math.max</code>.',
      realWorld: 'Choosing the best of three bids, scores or sensor readings.',
      inputFmt: 'Three numbers.', outputFmt: 'The largest number.', constraints: 'Numbers within safe integer range.',
      sample: { input: 'max3(3, 9, 5)', output: '9', explain: '9 is larger than 3 and 5.' },
      tests: [{ name: 'middle largest', args: [3, 9, 5], expected: 9 }, { name: 'first largest', args: [10, 2, 8], expected: 10 }, { name: 'ties', args: [4, 4, 1], expected: 4, hidden: true }, { name: 'negatives', args: [-5, -1, -9], expected: -1, hidden: true }],
      hints: ['Assume a is largest, then compare with b and c.', 'Update the answer when a larger value appears.'],
      editorial: ['A running maximum starts with the first value and updates on each larger candidate.', 'This generalises directly to arrays.'],
      complexity: { time: 'O(1)', space: 'O(1)' },
      starter: 'function max3(a, b, c) {\n  \n}\n',
      solutions: { javascript: 'function max3(a, b, c) {\n  let m = a;\n  if (b > m) m = b;\n  if (c > m) m = c;\n  return m;\n}\n', python: PY.max3 }
    }),
    P({
      id: 'rh-p-0005', fn: 'factorial', title: 'Factorial of n', topic: 'Loops', difficulty: 'Easy',
      tags: ['iteration', 'math'],
      description: 'Write <code>factorial(n)</code> returning n! = 1 × 2 × … × n. By definition 0! = 1.',
      realWorld: 'Counting permutations, combinations and arrangements in probability and scheduling.',
      inputFmt: 'A non-negative integer n (0 ≤ n ≤ 12 for exact safe integers).', outputFmt: 'Integer n!.', constraints: '0 ≤ n ≤ 12.',
      sample: { input: 'factorial(5)', output: '120', explain: '1×2×3×4×5 = 120.' },
      tests: [{ name: 'five', args: [5], expected: 120 }, { name: 'zero', args: [0], expected: 1 }, { name: 'one', args: [1], expected: 1, hidden: true }, { name: 'ten', args: [10], expected: 3628800, hidden: true }],
      hints: ['Start the result at 1, not 0.', 'Multiply by every integer from 2 to n.'],
      editorial: ['The loop accumulates a product; starting at 1 keeps n=0 and n=1 correct.', 'A recursive version is also common, but the iterative form uses constant stack space.'],
      complexity: { time: 'O(n)', space: 'O(1)' },
      starter: 'function factorial(n) {\n  \n}\n',
      solutions: { javascript: 'function factorial(n) {\n  let r = 1;\n  for (let i = 2; i <= n; i++) r *= i;\n  return r;\n}\n', python: PY.fact }
    }),
    P({
      id: 'rh-p-0006', fn: 'fib', title: 'Nth Fibonacci Number', topic: 'Loops', difficulty: 'Easy',
      tags: ['iteration', 'sequence'],
      description: 'Write <code>fib(n)</code> returning the n-th Fibonacci number with <code>fib(0)=0</code>, <code>fib(1)=1</code> and <code>fib(n)=fib(n-1)+fib(n-2)</code>.',
      realWorld: 'Growth models, golden-ratio layouts, and as a stepping stone to dynamic programming.',
      inputFmt: 'Integer n (0 ≤ n ≤ 30).', outputFmt: 'The n-th Fibonacci number.', constraints: '0 ≤ n ≤ 30.',
      sample: { input: 'fib(6)', output: '8', explain: 'Sequence 0,1,1,2,3,5,8; index 6 is 8.' },
      tests: [{ name: 'six', args: [6], expected: 8 }, { name: 'zero', args: [0], expected: 0 }, { name: 'one', args: [1], expected: 1, hidden: true }, { name: 'ten', args: [10], expected: 55, hidden: true }],
      hints: ['Keep two rolling values a and b.', 'Each step moves a to b and b to a+b.'],
      editorial: ['The rolling-variable method runs in O(n) time and O(1) space.', 'A naive recursion recomputes the same values exponentially; memoisation or iteration fixes that.'],
      complexity: { time: 'O(n)', space: 'O(1)' },
      starter: 'function fib(n) {\n  \n}\n',
      solutions: { javascript: 'function fib(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) { const t = a; a = b; b = t + b; }\n  return a;\n}\n', python: PY.fib }
    }),
    P({
      id: 'rh-p-0007', fn: 'reverseString', title: 'Reverse a String', topic: 'Strings', difficulty: 'Easy',
      tags: ['strings'],
      description: 'Write <code>reverseString(s)</code> returning the characters of s in reverse order.',
      realWorld: 'Palindrome checks, text effects, and reversing token sequences in parsers.',
      inputFmt: 'A string s (0–200 chars).', outputFmt: 'The reversed string.', constraints: 'Length ≤ 200.',
      sample: { input: 'reverseString("hello")', output: '"olleh"', explain: 'Characters h e l l o become o l l e h.' },
      tests: [{ name: 'hello', args: ['hello'], expected: 'olleh' }, { name: 'empty', args: [''], expected: '' }, { name: 'palindrome word', args: ['level'], expected: 'level', hidden: true }, { name: 'spaces', args: ['a b'], expected: 'b a', hidden: true }],
      hints: ['You can iterate from the last index to 0.', 'JavaScript also offers split("").reverse().join("").'],
      editorial: ['Reversing builds a new string because strings are immutable in most languages.', 'The two-pointer approach swaps ends in place when the string is a mutable character array.'],
      complexity: { time: 'O(n)', space: 'O(n)' },
      starter: 'function reverseString(s) {\n  \n}\n',
      solutions: { javascript: 'function reverseString(s) {\n  return String(s).split("").reverse().join("");\n}\n', python: PY.rev }
    }),
    P({
      id: 'rh-p-0008', fn: 'countVowels', title: 'Count Vowels', topic: 'Strings', difficulty: 'Easy',
      tags: ['strings', 'counting'],
      description: 'Write <code>countVowels(s)</code> returning the number of vowels (a, e, i, o, u, case-insensitive) in s.',
      realWorld: 'Text analytics, readability scoring and simple NLP feature extraction.',
      inputFmt: 'A string.', outputFmt: 'Integer count.', constraints: 'Length ≤ 1000.',
      sample: { input: 'countVowels("Education")', output: '5', explain: 'E, u, a, i, o are five vowels.' },
      tests: [{ name: 'education', args: ['Education'], expected: 5 }, { name: 'no vowels', args: ['rhythm'], expected: 0 }, { name: 'all vowels', args: ['aeiou'], expected: 5, hidden: true }, { name: 'empty', args: [''], expected: 0, hidden: true }],
      hints: ['Convert to lowercase once.', 'Check whether each character is in "aeiou".'],
      editorial: ['A single pass with a set membership test gives linear time.', 'Counting patterns like this underpin frequency analysis.'],
      complexity: { time: 'O(n)', space: 'O(1)' },
      starter: 'function countVowels(s) {\n  \n}\n',
      solutions: { javascript: 'function countVowels(s) {\n  const set = new Set("aeiou");\n  let n = 0;\n  for (const ch of String(s).toLowerCase()) if (set.has(ch)) n++;\n  return n;\n}\n', python: PY.vowels }
    }),
    P({
      id: 'rh-p-0009', fn: 'isPalindrome', title: 'Valid Palindrome', topic: 'Strings', difficulty: 'Easy',
      tags: ['two pointers', 'strings'],
      description: 'Write <code>isPalindrome(s)</code> that ignores case and non-alphanumeric characters and returns whether the remaining text reads the same forwards and backwards.',
      realWorld: 'Data validation, DNA sequence checks and classic interview two-pointer practice.',
      inputFmt: 'A string s.', outputFmt: 'Boolean.', constraints: 'Length ≤ 1000.',
      sample: { input: 'isPalindrome("A man, a plan, a canal: Panama")', output: 'true', explain: 'Ignoring punctuation and case gives a palindrome.' },
      tests: [{ name: 'classic', args: ['A man, a plan, a canal: Panama'], expected: true }, { name: 'not', args: ['hello'], expected: false }, { name: 'spaces only', args: ['   '], expected: true, hidden: true }, { name: 'simple', args: ['RaceCar'], expected: true, hidden: true }],
      hints: ['Use two pointers moving inward.', 'Skip characters that are not letters or digits.'],
      editorial: ['Two pointers compare mirrored characters and skip noise, using O(1) extra space.', 'A filtered-and-reversed string is simpler but uses O(n) space.'],
      complexity: { time: 'O(n)', space: 'O(1)' },
      starter: 'function isPalindrome(s) {\n  \n}\n',
      solutions: { javascript: 'function isPalindrome(s) {\n  const t = String(s).toLowerCase().replace(/[^a-z0-9]/g, "");\n  return t === t.split("").reverse().join("");\n}\n', python: PY.pal }
    }),
    P({
      id: 'rh-p-0010', fn: 'sumArray', title: 'Sum of Array Elements', topic: 'Arrays', difficulty: 'Beginner',
      tags: ['arrays', 'accumulator'],
      description: 'Write <code>sumArray(a)</code> returning the sum of all numbers in the array.',
      realWorld: 'Totalling cart values, monthly expenses or measurement readings.',
      inputFmt: 'An array of numbers.', outputFmt: 'The sum.', constraints: '0 ≤ length ≤ 1000; values within safe range.',
      sample: { input: 'sumArray([1, 2, 3, 4])', output: '10', explain: '1+2+3+4 = 10.' },
      tests: [{ name: 'four', args: [[1, 2, 3, 4]], expected: 10 }, { name: 'empty', args: [[]], expected: 0 }, { name: 'negatives', args: [[-1, 1, 5]], expected: 5, hidden: true }],
      hints: ['Use an accumulator starting at 0.', 'Add each element once.'],
      editorial: ['The accumulator pattern is the basis of reduce and many aggregations.', 'An empty array correctly sums to zero.'],
      complexity: { time: 'O(n)', space: 'O(1)' },
      starter: 'function sumArray(a) {\n  \n}\n',
      solutions: { javascript: 'function sumArray(a) {\n  return (a || []).reduce((s, x) => s + x, 0);\n}\n', python: PY.sum }
    }),
    P({
      id: 'rh-p-0011', fn: 'linearSearch', title: 'Linear Search', topic: 'Searching', difficulty: 'Easy',
      tags: ['search', 'arrays'],
      description: 'Write <code>linearSearch(a, x)</code> returning the first index of x in array a, or -1 if it is absent.',
      realWorld: 'Finding a contact in an unsorted list or a product in a small inventory.',
      inputFmt: 'Array a and target x.', outputFmt: 'Index or -1.', constraints: 'Length ≤ 10,000.',
      sample: { input: 'linearSearch([4, 2, 9, 7], 9)', output: '2', explain: '9 is at zero-based index 2.' },
      tests: [{ name: 'found', args: [[4, 2, 9, 7], 9], expected: 2 }, { name: 'missing', args: [[1, 2], 5], expected: -1 }, { name: 'first index', args: [[5, 5, 5], 5], expected: 0, hidden: true }],
      hints: ['Check elements in order.', 'Return immediately when found; return -1 after the loop.'],
      editorial: ['Linear search needs no sorting and works on any list, at O(n) worst case.', 'Returning the first match preserves ordering semantics.'],
      complexity: { time: 'O(n)', space: 'O(1)' },
      starter: 'function linearSearch(a, x) {\n  \n}\n',
      solutions: { javascript: 'function linearSearch(a, x) {\n  for (let i = 0; i < a.length; i++) if (a[i] === x) return i;\n  return -1;\n}\n', python: PY.lin }
    }),
    P({
      id: 'rh-p-0012', fn: 'binarySearch', title: 'Binary Search', topic: 'Searching', difficulty: 'Medium',
      tags: ['binary search', 'sorted arrays'],
      description: 'Write <code>binarySearch(a, x)</code> for a <strong>sorted ascending</strong> array. Return the index of x or -1. Do not use built-in index lookup.',
      realWorld: 'Searching sorted database indexes, dictionaries and log-structured data.',
      inputFmt: 'Sorted number array a and target x.', outputFmt: 'Index or -1.', constraints: 'Length ≤ 100,000.',
      sample: { input: 'binarySearch([1, 3, 5, 7, 9], 7)', output: '3', explain: 'Halving locates 7 at index 3.' },
      tests: [{ name: 'found', args: [[1, 3, 5, 7, 9], 7], expected: 3 }, { name: 'missing', args: [[1, 3, 5], 4], expected: -1 }, { name: 'single', args: [[8], 8], expected: 0, hidden: true }, { name: 'edges', args: [[2, 4, 6], 2], expected: 0, hidden: true }],
      hints: ['Maintain lo and hi inclusive bounds.', 'Compare the middle element and discard the half that cannot contain x.'],
      editorial: ['Each comparison halves the range, giving O(log n).', 'Use floor((lo+hi)/2); in languages with fixed-width integers use lo + ((hi-lo)>>1) to avoid overflow.'],
      complexity: { time: 'O(log n)', space: 'O(1)' },
      starter: 'function binarySearch(a, x) {\n  \n}\n',
      solutions: { javascript: 'function binarySearch(a, x) {\n  let lo = 0, hi = a.length - 1;\n  while (lo <= hi) {\n    const mid = (lo + hi) >> 1;\n    if (a[mid] === x) return mid;\n    if (a[mid] < x) lo = mid + 1; else hi = mid - 1;\n  }\n  return -1;\n}\n', python: PY.bin }
    }),
    P({
      id: 'rh-p-0013', fn: 'bubbleSort', title: 'Bubble Sort', topic: 'Sorting', difficulty: 'Easy',
      tags: ['sorting', 'comparison'],
      description: 'Write <code>bubbleSort(a)</code> returning a sorted <strong>copy</strong> of the array in ascending order using the bubble-sort idea (repeated adjacent swaps).',
      realWorld: 'Teaching sorting mechanics; occasionally used in tiny or nearly-sorted datasets.',
      inputFmt: 'Array of numbers.', outputFmt: 'New sorted array.', constraints: 'Length ≤ 200.',
      sample: { input: 'bubbleSort([3, 1, 2])', output: '[1, 2, 3]', explain: 'Adjacent swaps move larger values right.' },
      tests: [{ name: 'basic', args: [[3, 1, 2]], expected: [1, 2, 3] }, { name: 'already', args: [[1, 2, 3]], expected: [1, 2, 3] }, { name: 'empty', args: [[]], expected: [], hidden: true }, { name: 'duplicates', args: [[5, 1, 5, 2]], expected: [1, 2, 5, 5], hidden: true }],
      hints: ['Copy the array first so the input is not mutated.', 'After each pass the largest remaining value bubbles to the end.'],
      editorial: ['Bubble sort is O(n²) and mainly educational; production code uses built-in sort or algorithms like quicksort/mergesort.', 'An early-exit flag when no swaps occur improves the best case to O(n).'],
      complexity: { time: 'O(n²)', space: 'O(n) for the copy' },
      starter: 'function bubbleSort(a) {\n  const b = a.slice();\n  // sort b\n  return b;\n}\n',
      solutions: { javascript: 'function bubbleSort(a) {\n  const b = a.slice();\n  const n = b.length;\n  for (let i = 0; i < n; i++)\n    for (let j = 0; j < n - i - 1; j++)\n      if (b[j] > b[j + 1]) { const t = b[j]; b[j] = b[j + 1]; b[j + 1] = t; }\n  return b;\n}\n', python: PY.bubble }
    }),
    P({
      id: 'rh-p-0014', fn: 'isPrime', title: 'Prime Number Check', topic: 'Number theory', difficulty: 'Medium',
      tags: ['math', 'primes'],
      description: 'Write <code>isPrime(n)</code> returning true exactly when n is a prime number greater than 1.',
      realWorld: 'Cryptography foundations, factorisation and number-theory features.',
      inputFmt: 'Integer n (0 ≤ n ≤ 1,000,000).', outputFmt: 'Boolean.', constraints: 'n ≤ 10⁶.',
      sample: { input: 'isPrime(17)', output: 'true', explain: '17 has no divisor between 2 and √17.' },
      tests: [{ name: 'seventeen', args: [17], expected: true }, { name: 'composite', args: [9], expected: false }, { name: 'one', args: [1], expected: false }, { name: 'two', args: [2], expected: true, hidden: true }, { name: 'large prime', args: [997], expected: true, hidden: true }],
      hints: ['Numbers below 2 are not prime.', 'It is enough to test divisors up to √n.'],
      editorial: ['If n has a factor larger than √n, the paired factor is smaller than √n, so checking to √n suffices.', 'Even-number handling can halve the work but is not required here.'],
      complexity: { time: 'O(√n)', space: 'O(1)' },
      starter: 'function isPrime(n) {\n  \n}\n',
      solutions: { javascript: 'function isPrime(n) {\n  if (n < 2) return false;\n  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;\n  return true;\n}\n', python: PY.prime }
    }),
    P({
      id: 'rh-p-0015', fn: 'twoSum', title: 'Two Sum', topic: 'Arrays', difficulty: 'Medium',
      tags: ['hash map', 'arrays'],
      description: 'Given an array of integers <code>nums</code> and a <code>target</code>, return the indices of the two numbers that add to target. Assume exactly one solution and do not use the same element twice. Return indices in ascending order.',
      realWorld: 'Matching transactions, pairing resources, and the most common hash-map interview pattern.',
      inputFmt: 'nums: number[], target: number.', outputFmt: '[i, j] indices.', constraints: '2 ≤ length ≤ 10⁴.',
      sample: { input: 'twoSum([2, 7, 11, 15], 9)', output: '[0, 1]', explain: '2 + 7 = 9 at indices 0 and 1.' },
      tests: [{ name: 'classic', args: [[2, 7, 11, 15], 9], expected: [0, 1] }, { name: 'later indices', args: [[3, 2, 4], 6], expected: [1, 2] }, { name: 'duplicates', args: [[3, 3], 6], expected: [0, 1], hidden: true }],
      hints: ['Store each value’s index in a map as you scan.', 'For current x, check whether target - x was seen.'],
      editorial: ['The hash map trades O(n) space for O(n) time versus O(n²) nested loops.', 'Check the complement before inserting the current value to avoid reusing it.'],
      complexity: { time: 'O(n)', space: 'O(n)' },
      starter: 'function twoSum(nums, target) {\n  \n}\n',
      solutions: { javascript: 'function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n', python: PY.two }
    }),
    P({
      id: 'rh-p-0016', fn: 'fizzBuzz', title: 'FizzBuzz', topic: 'Real-world tasks', difficulty: 'Easy',
      tags: ['loops', 'conditionals', 'interview classic'],
      description: 'Write <code>fizzBuzz(n)</code> returning an array of length n for numbers 1..n: "Fizz" for multiples of 3, "Buzz" for multiples of 5, "FizzBuzz" for multiples of both, otherwise the number as a string.',
      realWorld: 'A classic screening exercise for loops, modulo and ordered conditions.',
      inputFmt: 'Integer n (1 ≤ n ≤ 100).', outputFmt: 'Array of strings.', constraints: '1 ≤ n ≤ 100.',
      sample: { input: 'fizzBuzz(5)', output: '["1","2","Fizz","4","Buzz"]', explain: '3 → Fizz, 5 → Buzz.' },
      tests: [{ name: 'five', args: [5], expected: ['1', '2', 'Fizz', '4', 'Buzz'] }, { name: 'fifteen', args: [15], expected: ['1', '2', 'Fizz', '4', 'Buzz', 'Fizz', '7', '8', 'Fizz', 'Buzz', '11', 'Fizz', '13', '14', 'FizzBuzz'] }, { name: 'one', args: [1], expected: ['1'], hidden: true }],
      hints: ['Check divisibility by 15 (or both) first.', 'Otherwise check 3 then 5.'],
      editorial: ['Ordering the most specific condition first prevents FizzBuzz being caught by the Fizz branch.', 'Building an array keeps the function pure and testable.'],
      complexity: { time: 'O(n)', space: 'O(n)' },
      starter: 'function fizzBuzz(n) {\n  const out = [];\n  \n  return out;\n}\n',
      solutions: { javascript: 'function fizzBuzz(n) {\n  const out = [];\n  for (let i = 1; i <= n; i++) {\n    if (i % 15 === 0) out.push("FizzBuzz");\n    else if (i % 3 === 0) out.push("Fizz");\n    else if (i % 5 === 0) out.push("Buzz");\n    else out.push(String(i));\n  }\n  return out;\n}\n', python: PY.fizz }
    })
  ];

  C.problemById = id => C.PROBLEMS.filter(p => p.id === id)[0] || null;
})();
