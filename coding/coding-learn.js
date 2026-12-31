/* ResumeHealth Coding — Learn Programming curriculum.
   24 shared lesson topics (concepts, exercises, quizzes) × 12 language tracks.
   Each language ships a real syntax kit for the core topics; lessons without a
   language-specific snippet still teach the shared concept honestly and link to
   the compiler. Coverage is shown in the UI rather than implied. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const C = RH2.Coding = RH2.Coding || {};

  /* 24-topic syllabus shared by every language track (Part 4). */
  C.LESSON_TOPICS = [
    { id: 't01', title: 'Introduction', icon: '🚀', intro: 'What the language is, where it runs, and what you can build with it.', syntax: 'Programs are text files translated or executed by a toolchain.', mistake: 'Trying to learn every feature before writing small programs.', exercise: 'Run the Hello World example and change the message.' },
    { id: 't02', title: 'Installation & setup', icon: '⚙️', intro: 'Install the runtime/compiler and an editor (VS Code is a safe default), then verify versions in a terminal.', syntax: 'Use the official installer or a version manager; verify with the language version command.', mistake: 'Editing files without saving or running the wrong file.', exercise: 'Create a project folder and run one program from the terminal.' },
    { id: 't03', title: 'Hello World', icon: '👋', intro: 'The smallest runnable program confirms your toolchain works.', syntax: 'Print a greeting to standard output.', mistake: 'Mismatched quotes or missing entry point.', exercise: 'Print your name and today’s date.' },
    { id: 't04', title: 'Syntax basics', icon: '🧱', intro: 'Statements, whitespace, comments, identifiers and reserved words.', syntax: 'Comments explain code; the compiler/interpreter ignores them.', mistake: 'Using reserved words as variable names.', exercise: 'Add three comments explaining a program.' },
    { id: 't05', title: 'Variables', icon: '📦', intro: 'Named storage for values; choose descriptive names and the right mutability.', syntax: 'Declare, assign, then read variables.', mistake: 'Shadowing variables accidentally or using uninitialised values.', exercise: 'Store name, age and city and print a sentence.' },
    { id: 't06', title: 'Data types', icon: '🔤', intro: 'Numbers (int/float), booleans, characters, strings and null/undefined.', syntax: 'Types define which operations are valid.', mistake: 'Adding a number to a numeric-looking string without conversion.', exercise: 'Declare one variable of each basic type and print its type/value.' },
    { id: 't07', title: 'Operators', icon: '➗', intro: 'Arithmetic, comparison, logical, assignment and modulo operators.', syntax: '+, -, *, /, %, ==/===, &&/||/!.', mistake: 'Using assignment = where comparison == was intended.', exercise: 'Compute the remainder of 17 divided by 5.' },
    { id: 't08', title: 'Conditional statements', icon: '🔀', intro: 'if / else if / else and switch choose branches from boolean conditions.', syntax: 'Conditions must evaluate to true/false.', mistake: 'Using = instead of ==/===; forgetting braces around multiple statements.', exercise: 'Classify a score as Fail/Pass/Distinction.' },
    { id: 't09', title: 'Loops', icon: '🔁', intro: 'for, while and do-while repeat work; choose for known counts, while for conditions.', syntax: 'Loop variables, conditions and updates must progress toward termination.', mistake: 'Off-by-one errors and infinite loops.', exercise: 'Print numbers 1..10 and their squares.' },
    { id: 't10', title: 'Functions', icon: '🧩', intro: 'Reusable named blocks with parameters and return values.', syntax: 'Define once, call many times; keep functions small and single-purpose.', mistake: 'Functions that do too much or mutate inputs unexpectedly.', exercise: 'Write a function that returns the maximum of two numbers.' },
    { id: 't11', title: 'Arrays', icon: '📚', intro: 'Ordered collections with index access; iterate, map, filter and reduce.', syntax: 'Indices usually start at 0; watch bounds.', mistake: 'Accessing index n in an array of length n.', exercise: 'Find the sum and average of five scores.' },
    { id: 't12', title: 'Strings', icon: '🔡', intro: 'Text as sequences of characters; concatenation, length, slicing and search.', syntax: 'Strings are often immutable; build new strings instead of editing in place.', mistake: 'Repeated concatenation in loops when a builder is available.', exercise: 'Count vowels and reverse a sentence.' },
    { id: 't13', title: 'Collections', icon: '🗂️', intro: 'Lists, sets and maps/dictionaries for ordered, unique and keyed data.', syntax: 'Choose List for order, Set for uniqueness, Map for key→value.', mistake: 'Using a list for frequent membership checks (use a set).', exercise: 'Count word frequencies in a paragraph.' },
    { id: 't14', title: 'Recursion', icon: '🪆', intro: 'A function calling itself with a smaller input until a base case.', syntax: 'Base case + recursive case + progress toward the base.', mistake: 'Missing base case or deep recursion without tail optimisation.', exercise: 'Compute factorial and Fibonacci recursively.' },
    { id: 't15', title: 'Object-oriented programming', icon: '🏛️', intro: 'Classes bundle data and behaviour; use encapsulation, inheritance and polymorphism.', syntax: 'Class → fields + methods; objects are instances.', mistake: 'Putting all logic in one giant class; breaking encapsulation.', exercise: 'Model a Book with title/author and a borrow() method.' },
    { id: 't16', title: 'Exception handling', icon: '🛟', intro: 'try/catch/finally handles runtime errors without crashing the program.', syntax: 'Throw/raise meaningful errors; catch at a boundary that can recover.', mistake: 'Catching everything and silently ignoring it.', exercise: 'Parse user input safely and report invalid numbers.' },
    { id: 't17', title: 'File handling', icon: '📄', intro: 'Read and write files through streams or whole-file helpers; always close resources.', syntax: 'Open → read/write → close (or use a context/using block).', mistake: 'Not handling missing files or leaving handles open.', exercise: 'Write three lines to a file and read them back.' },
    { id: 't18', title: 'Modules & packages', icon: '📦', intro: 'Split code into modules and reuse libraries from a package manager.', syntax: 'Export/import (or include/require) with explicit names.', mistake: 'Circular dependencies and wildcard imports.', exercise: 'Move math helpers into a module and import them.' },
    { id: 't19', title: 'Database connectivity', icon: '🗄️', intro: 'Connect to a database with a driver, use parameterised queries and release connections.', syntax: 'Prepare statements; never concatenate user input into SQL.', mistake: 'SQL injection via string concatenation.', exercise: 'Create a table and insert/query one row (or use the SQL track).' },
    { id: 't20', title: 'Advanced topics', icon: '🧠', intro: 'Concurrency/async, generics, memory model, testing, logging and performance basics.', syntax: 'Prefer clarity; measure before optimising.', mistake: 'Premature optimisation and ignoring error paths.', exercise: 'Add unit tests for three functions.' },
    { id: 't21', title: 'Projects', icon: '🛠️', intro: 'Apply the language through the guided projects in the Projects tab.', syntax: 'Build small, complete programs with input, logic and output.', mistake: 'Tutorial hell — follow along without building independently.', exercise: 'Complete the Calculator project without copying.' },
    { id: 't22', title: 'Interview prep', icon: '🎯', intro: 'Practice language-specific questions and explain complexity out loud.', syntax: 'Clarify → examples → brute force → optimise → code → test.', mistake: 'Jumping to code without clarifying constraints.', exercise: 'Solve two Code Practice problems in this language.' },
    { id: 't23', title: 'Practice problems', icon: '🏋️', intro: 'Use Code Practice and DSA Mastery; start Beginner/Easy and keep a streak.', syntax: 'Read tests, run samples, then submit.', mistake: 'Only reading solutions without typing and testing code.', exercise: 'Solve one problem today and review its editorial.' },
    { id: 't24', title: 'Next steps', icon: '📈', intro: 'Build projects, read other people’s code, learn Git and publish your work.', syntax: 'Small consistent practice beats occasional marathons.', mistake: 'Collecting certificates without shipped code.', exercise: 'Push a small project to GitHub and add it to your ResumeHealth resume.' }
  ];

  /* Compact real syntax kits for the core topics of each language. */
  const K = {
    javascript: {
      setup: 'Install Node.js (LTS) from nodejs.org. Run `node -v`. Execute a file with `node app.js`; use the built-in Compiler tab for zero setup.',
      snippets: {
        t03: 'console.log("Hello, World!");',
        t05: 'let name = "Asha";\nconst age = 21;\nconsole.log(name, age);',
        t07: 'let a = 17;\nconsole.log(a % 5); // 2',
        t08: 'let score = 72;\nif (score >= 75) console.log("Distinction");\nelse if (score >= 40) console.log("Pass");\nelse console.log("Fail");',
        t09: 'for (let i = 1; i <= 10; i++) console.log(i, i * i);',
        t10: 'function max2(a, b) { return a > b ? a : b; }\nconsole.log(max2(3, 8));',
        t11: 'const scores = [80, 90, 70];\nconst sum = scores.reduce((s, x) => s + x, 0);\nconsole.log(sum / scores.length);',
        t12: 'const s = "Hello World";\nconsole.log(s.length, s.slice(0, 5));',
        t13: 'const freq = new Map();\nfor (const w of "a b a".split(" ")) freq.set(w, (freq.get(w) || 0) + 1);',
        t14: 'function fact(n){ return n <= 1 ? 1 : n * fact(n - 1); }',
        t15: 'class Book {\n  constructor(title, author){ this.title = title; this.author = author; this.borrowed = false; }\n  borrow(){ this.borrowed = true; }\n}',
        t16: 'try { JSON.parse("{ bad"); } catch (e) { console.log("Invalid JSON:", e.message); }',
        t17: '// Browser: use File/Blob downloads. Node:\n// const fs = require("fs");\n// fs.writeFileSync("a.txt", "hello");\n// console.log(fs.readFileSync("a.txt", "utf8"));',
        t18: '// math.js\nexport const add = (a,b)=>a+b;\n// app.js\n// import { add } from "./math.js";'
      }
    },
    python: {
      setup: 'Install Python 3 from python.org (tick “Add to PATH”). Verify with `python --version`. Run `python app.py`.',
      snippets: {
        t03: 'print("Hello, World!")',
        t05: 'name = "Asha"\nage = 21\nprint(name, age)',
        t07: 'a = 17\nprint(a % 5)  # 2',
        t08: 'score = 72\nif score >= 75:\n    print("Distinction")\nelif score >= 40:\n    print("Pass")\nelse:\n    print("Fail")',
        t09: 'for i in range(1, 11):\n    print(i, i * i)',
        t10: 'def max2(a, b):\n    return a if a > b else b\nprint(max2(3, 8))',
        t11: 'scores = [80, 90, 70]\nprint(sum(scores) / len(scores))',
        t12: 's = "Hello World"\nprint(len(s), s[:5])',
        t13: 'freq = {}\nfor w in "a b a".split():\n    freq[w] = freq.get(w, 0) + 1',
        t14: 'def fact(n):\n    return 1 if n <= 1 else n * fact(n - 1)',
        t15: 'class Book:\n    def __init__(self, title, author):\n        self.title = title; self.author = author; self.borrowed = False\n    def borrow(self):\n        self.borrowed = True',
        t16: 'try:\n    int("abc")\nexcept ValueError as e:\n    print("Invalid number:", e)',
        t17: 'with open("a.txt", "w") as f:\n    f.write("hello")\nwith open("a.txt") as f:\n    print(f.read())',
        t18: '# math_utils.py\ndef add(a, b): return a + b\n# from math_utils import add'
      }
    },
    java: {
      setup: 'Install JDK 17+ (e.g. Temurin). Verify `java -version` and `javac -version`. Compile with `javac Main.java`, run `java Main`.',
      snippets: {
        t03: 'class Main { public static void main(String[] a){ System.out.println("Hello, World!"); } }',
        t05: 'String name = "Asha"; int age = 21;\nSystem.out.println(name + " " + age);',
        t07: 'int a = 17; System.out.println(a % 5); // 2',
        t08: 'int score = 72;\nSystem.out.println(score >= 40 ? "Pass" : "Fail");',
        t09: 'for (int i = 1; i <= 10; i++) System.out.println(i + " " + i*i);',
        t10: 'static int max2(int a, int b){ return Math.max(a,b); }',
        t11: 'int[] s = {80,90,70}; int sum=0;\nfor(int x:s) sum+=x;',
        t12: 'String s = "Hello";\nSystem.out.println(s.length() + " " + s.substring(0,3));',
        t13: 'java.util.Map<String,Integer> f = new java.util.HashMap<>();\nf.merge("a",1,Integer::sum);',
        t14: 'static long fact(int n){ return n<=1?1:n*fact(n-1); }',
        t15: 'class Book { String title; boolean borrowed;\n  Book(String t){ title=t; }\n  void borrow(){ borrowed=true; } }',
        t16: 'try { Integer.parseInt("x"); }\ncatch (NumberFormatException e){ System.out.println("bad number"); }',
        t17: '// java.nio.file.Files.readString / writeString (Java 11+)',
        t18: '// package com.example; public class MathUtils { public static int add(int a,int b){return a+b;} }'
      }
    },
    c: {
      setup: 'Install GCC/Clang (MinGW on Windows, build-essential on Linux, Xcode tools on macOS). Compile: `gcc app.c -o app && ./app`.',
      snippets: {
        t03: '#include <stdio.h>\nint main(){ printf("Hello, World!\\n"); return 0; }',
        t05: 'char name[] = "Asha"; int age = 21;\nprintf("%s %d\\n", name, age);',
        t07: 'int a=17; printf("%d\\n", a%5);',
        t08: 'int score=72;\nprintf("%s\\n", score>=40 ? "Pass" : "Fail");',
        t09: 'for(int i=1;i<=10;i++) printf("%d %d\\n", i, i*i);',
        t10: 'int max2(int a,int b){ return a>b?a:b; }',
        t11: 'int s[]={80,90,70}; int sum=0;\nfor(int i=0;i<3;i++) sum+=s[i];',
        t12: 'char s[]="Hello";\nprintf("%zu\\n", strlen(s)); /* #include <string.h> */',
        t13: '/* Use arrays/structs or a small hash map library */',
        t14: 'long fact(int n){ return n<=1?1:n*fact(n-1); }',
        t15: 'typedef struct { char title[80]; int borrowed; } Book;\nvoid borrow(Book* b){ b->borrowed=1; }',
        t16: '/* Check return values; setjmp/longjmp for non-local errors */',
        t17: 'FILE* f=fopen("a.txt","w"); fprintf(f,"hello"); fclose(f);',
        t18: '/* Compile multiple .c files together; declare shared functions in .h headers */'
      }
    },
    cpp: {
      setup: 'Install a C++17 compiler (GCC/Clang/MSVC). Compile `g++ -std=c++17 app.cpp -o app`.',
      snippets: {
        t03: '#include <iostream>\nint main(){ std::cout << "Hello, World!\\n"; }',
        t05: 'std::string name="Asha"; int age=21;\nstd::cout << name << " " << age;',
        t07: 'int a=17; std::cout << a%5;',
        t08: 'int score=72;\nstd::cout << (score>=40 ? "Pass" : "Fail");',
        t09: 'for(int i=1;i<=10;i++) std::cout<<i<<" "<<i*i<<"\\n";',
        t10: 'int max2(int a,int b){ return std::max(a,b); }',
        t11: 'std::vector<int> s={80,90,70};\nint sum=std::accumulate(s.begin(),s.end(),0);',
        t12: 'std::string s="Hello";\nstd::cout << s.size() << " " << s.substr(0,3);',
        t13: 'std::map<std::string,int> freq; freq["a"]++;',
        t14: 'long long fact(int n){ return n<=1?1:n*fact(n-1); }',
        t15: 'class Book { std::string title; bool borrowed=false;\npublic: void borrow(){ borrowed=true; } };',
        t16: 'try { throw std::runtime_error("x"); }\ncatch (const std::exception& e){ std::cout << e.what(); }',
        t17: 'std::ofstream("a.txt") << "hello";',
        t18: '// Separate .hpp declarations and .cpp definitions; link together'
      }
    },
    typescript: {
      setup: 'Install Node.js and TypeScript (`npm i -g typescript`). Compile `tsc app.ts` or run with `tsx app.ts`.',
      snippets: {
        t03: 'const greeting: string = "Hello, World!";\nconsole.log(greeting);',
        t05: 'const name: string = "Asha";\nconst age: number = 21;',
        t07: 'const a: number = 17;\nconsole.log(a % 5);',
        t08: 'const score: number = 72;\nconsole.log(score >= 40 ? "Pass" : "Fail");',
        t09: 'for (let i = 1; i <= 10; i++) console.log(i, i*i);',
        t10: 'function max2(a: number, b: number): number { return a > b ? a : b; }',
        t11: 'const scores: number[] = [80, 90, 70];',
        t12: 'const s: string = "Hello";\nconsole.log(s.length, s.slice(0,3));',
        t13: 'const freq = new Map<string, number>();',
        t14: 'function fact(n: number): number { return n <= 1 ? 1 : n * fact(n-1); }',
        t15: 'class Book { constructor(public title: string, public borrowed = false) {} borrow(){ this.borrowed = true; } }',
        t16: 'try { JSON.parse("{bad"); } catch (e) { console.log((e as Error).message); }',
        t17: '// Node: import { writeFileSync } from "fs";',
        t18: '// export interface User { id: number; name: string }'
      }
    },
    php: {
      setup: 'Install PHP 8+ and verify `php -v`. Run a file with `php app.php` or serve with `php -S localhost:8000`.',
      snippets: {
        t03: '<?php echo "Hello, World!\\n";',
        t05: '$name = "Asha"; $age = 21;\necho "$name $age";',
        t07: '$a = 17; echo $a % 5;',
        t08: '$score = 72; echo $score >= 40 ? "Pass" : "Fail";',
        t09: 'for ($i=1; $i<=10; $i++) echo "$i ".($i*$i)."\\n";',
        t10: 'function max2($a,$b){ return $a>$b?$a:$b; }',
        t11: '$s=[80,90,70]; echo array_sum($s)/count($s);',
        t12: '$s="Hello"; echo strlen($s)." ".substr($s,0,3);',
        t13: '$f=[]; foreach(explode(" ","a b a") as $w) $f[$w]=($f[$w]??0)+1;',
        t14: 'function fact($n){ return $n<=1?1:$n*fact($n-1); }',
        t15: 'class Book { public $title; public $borrowed=false;\n function __construct($t){ $this->title=$t; }\n function borrow(){ $this->borrowed=true; } }',
        t16: 'try { throw new Exception("bad"); } catch (Exception $e) { echo $e->getMessage(); }',
        t17: 'file_put_contents("a.txt","hello"); echo file_get_contents("a.txt");',
        t18: '// require "math.php"; use Composer packages via vendor/autoload.php'
      }
    },
    go: {
      setup: 'Install Go (go.dev/dl). Verify `go version`. Run `go run app.go`; modules with `go mod init`.',
      snippets: {
        t03: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("Hello, World!") }',
        t05: 'name := "Asha"; age := 21\nfmt.Println(name, age)',
        t07: 'a := 17; fmt.Println(a % 5)',
        t08: 'score := 72\nif score >= 40 { fmt.Println("Pass") } else { fmt.Println("Fail") }',
        t09: 'for i := 1; i <= 10; i++ { fmt.Println(i, i*i) }',
        t10: 'func max2(a,b int) int { if a>b {return a}; return b }',
        t11: 's := []int{80,90,70}; sum := 0\nfor _, x := range s { sum += x }',
        t12: 's := "Hello"; fmt.Println(len(s), s[:3])',
        t13: 'freq := map[string]int{}; freq["a"]++',
        t14: 'func fact(n int) int { if n<=1 {return 1}; return n*fact(n-1) }',
        t15: 'type Book struct { Title string; Borrowed bool }\nfunc (b *Book) Borrow(){ b.Borrowed = true }',
        t16: '// errors are returned as values: v, err := strconv.Atoi("x"); if err != nil { ... }',
        t17: 'os.WriteFile("a.txt", []byte("hello"), 0644)',
        t18: '// package mathutils; func Add(a,b int) int { return a+b }'
      }
    },
    kotlin: {
      setup: 'Install JDK + Kotlin (or use IntelliJ). Run with `kotlinc app.kt -include-runtime -d app.jar && java -jar app.jar`.',
      snippets: {
        t03: 'fun main() { println("Hello, World!") }',
        t05: 'val name = "Asha"; var age = 21\nprintln("$name $age")',
        t07: 'val a = 17; println(a % 5)',
        t08: 'val score = 72\nprintln(if (score >= 40) "Pass" else "Fail")',
        t09: 'for (i in 1..10) println("$i ${i*i}")',
        t10: 'fun max2(a: Int, b: Int) = if (a > b) a else b',
        t11: 'val s = listOf(80,90,70); println(s.average())',
        t12: 'val s = "Hello"; println("${s.length} ${s.take(3)}")',
        t13: 'val f = mutableMapOf<String,Int>(); f["a"] = (f["a"]?:0)+1',
        t14: 'fun fact(n: Int): Long = if (n<=1) 1 else n*fact(n-1)',
        t15: 'class Book(val title: String, var borrowed: Boolean = false) { fun borrow(){ borrowed = true } }',
        t16: 'try { "x".toInt() } catch (e: NumberFormatException) { println("bad") }',
        t17: 'java.io.File("a.txt").writeText("hello")',
        t18: '// packages + import; Gradle/Maven manage dependencies'
      }
    },
    dart: {
      setup: 'Install the Dart SDK (or Flutter). Verify `dart --version`. Run `dart run app.dart`.',
      snippets: {
        t03: 'void main() { print("Hello, World!"); }',
        t05: 'String name = "Asha"; int age = 21;\nprint("$name $age");',
        t07: 'int a = 17; print(a % 5);',
        t08: 'int score = 72;\nprint(score >= 40 ? "Pass" : "Fail");',
        t09: 'for (int i=1;i<=10;i++) print("$i ${i*i}");',
        t10: 'int max2(int a,int b) => a>b?a:b;',
        t11: 'var s=[80,90,70]; print(s.reduce((a,b)=>a+b)/s.length);',
        t12: 'var s="Hello"; print("${s.length} ${s.substring(0,3)}");',
        t13: 'var f=<String,int>{}; f["a"]=(f["a"]??0)+1;',
        t14: 'int fact(int n) => n<=1?1:n*fact(n-1);',
        t15: 'class Book { String title; bool borrowed=false;\n Book(this.title); void borrow(){ borrowed=true; } }',
        t16: 'try { int.parse("x"); } on FormatException { print("bad"); }',
        t17: 'import "dart:io"; File("a.txt").writeAsString("hello");',
        t18: '// import "package:..." after adding to pubspec.yaml'
      }
    },
    rust: {
      setup: 'Install Rust via rustup (rustup.rs). Verify `rustc --version`. Compile `rustc app.rs -o app` or use `cargo run`.',
      snippets: {
        t03: 'fn main() { println!("Hello, World!"); }',
        t05: 'let name = "Asha"; let age = 21;\nprintln!("{name} {age}");',
        t07: 'let a = 17; println!("{}", a % 5);',
        t08: 'let score = 72;\nprintln!("{}", if score >= 40 { "Pass" } else { "Fail" });',
        t09: 'for i in 1..=10 { println!("{} {}", i, i*i); }',
        t10: 'fn max2(a:i32,b:i32)->i32 { if a>b {a} else {b} }',
        t11: 'let s = [80,90,70]; let sum:i32 = s.iter().sum();',
        t12: 'let s = "Hello"; println!("{} {}", s.len(), &s[..3]);',
        t13: 'use std::collections::HashMap; let mut f = HashMap::new(); *f.entry("a").or_insert(0)+=1;',
        t14: 'fn fact(n:u64)->u64 { if n<=1 {1} else {n*fact(n-1)} }',
        t15: 'struct Book { title: String, borrowed: bool }\nimpl Book { fn borrow(&mut self){ self.borrowed=true; } }',
        t16: '// Result<T,E>: "x".parse::<i32>().unwrap_or(0);',
        t17: 'std::fs::write("a.txt","hello").unwrap();',
        t18: '// cargo modules; declare mod math; use math::add;'
      }
    },
    sql: {
      setup: 'Use the SQL track in the online compiler (SQLite engine via Judge0 when configured), or install SQLite/DB Browser.',
      snippets: {
        t03: 'SELECT "Hello, World!" AS greeting;',
        t05: 'SELECT name, age FROM people;',
        t07: 'SELECT 17 % 5 AS remainder;',
        t08: "SELECT CASE WHEN score >= 40 THEN 'Pass' ELSE 'Fail' END FROM exams;",
        t09: '-- SQL works on sets; generate_series or a numbers table replaces loops',
        t10: 'CREATE FUNCTION / use views for reusable logic (dialect-specific).',
        t11: 'SELECT AVG(score) FROM scores;',
        t12: "SELECT UPPER(name), LENGTH(name) FROM users;",
        t13: 'SELECT category, COUNT(*) FROM items GROUP BY category;',
        t14: '-- Recursive CTE:\nWITH RECURSIVE f(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM f WHERE n<10) SELECT * FROM f;',
        t15: '-- Tables model entities; foreign keys model relationships.',
        t16: '-- Use transactions and constraints; handle errors in application code.',
        t17: '-- LOAD DATA / COPY or import CSV; databases manage their own storage.',
        t18: '-- Views, stored procedures and extensions organise database logic.',
        t19: 'CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL);\nINSERT INTO users(email) VALUES ("a@b.com");\nSELECT * FROM users;',
        t20: 'CREATE INDEX idx_users_email ON users(email);',
        t21: '-- Project: schema + queries for a library or expense tracker.',
        t22: '-- Practice JOINs, GROUP BY, window functions and subqueries.',
        t23: '-- Solve SQL-tagged Code Practice problems.',
        t24: '-- Connect SQL skills to backend projects and your resume.'
      }
    }
  };

  C.LEARN_LANGS = [
    { id: 'c', name: 'C', tag: 'Systems · compiled' },
    { id: 'cpp', name: 'C++', tag: 'Systems · competitive' },
    { id: 'java', name: 'Java', tag: 'Enterprise · Android' },
    { id: 'python', name: 'Python', tag: 'Beginner · AI · Data' },
    { id: 'javascript', name: 'JavaScript', tag: 'Web · Node' },
    { id: 'typescript', name: 'TypeScript', tag: 'Typed JavaScript' },
    { id: 'sql', name: 'SQL', tag: 'Databases' },
    { id: 'php', name: 'PHP', tag: 'Web backend' },
    { id: 'go', name: 'Go', tag: 'Cloud · concurrency' },
    { id: 'kotlin', name: 'Kotlin', tag: 'Android · JVM' },
    { id: 'dart', name: 'Dart', tag: 'Flutter' },
    { id: 'rust', name: 'Rust', tag: 'Safe systems' }
  ];
  C.learnLangById = id => C.LEARN_LANGS.filter(l => l.id === id)[0] || C.LEARN_LANGS[3];
  C.learnKit = id => K[id] || K.javascript;

  /* Guided real-world projects (Part 5). */
  C.PROJECTS = [
    { id: 'pj-calc', level: 'Beginner', title: 'Calculator', stack: 'Any language', brief: 'A menu-driven calculator supporting + − × ÷ with division-by-zero handling.', req: ['Read two numbers and an operator', 'Compute and print the result', 'Reject division by zero', 'Allow repeated calculations until the user quits'], arch: 'Single main loop + pure calculate(a,b,op) function.', steps: ['Print menu', 'Read inputs', 'Call calculate', 'Print result', 'Loop or exit'], code: 'function calculate(a,b,op){\n if(op==="/" && b===0) return "Cannot divide by zero";\n return { "+":a+b, "-":a-b, "*":a*b, "/":a/b }[op];\n}', test: 'Try 10 / 2, 5 / 0 and invalid operators.', deploy: 'Ship as a CLI or a small web page; add it to your resume projects.' },
    { id: 'pj-guess', level: 'Beginner', title: 'Number Guessing Game', stack: 'Any language', brief: 'The program picks a random number; the player guesses with high/low hints and a move counter.', req: ['Random target 1–100', 'High/low feedback', 'Count attempts', 'Win message and replay'], arch: 'Game state object + loop.', steps: ['Generate target', 'Read guess', 'Compare and hint', 'Increment count', 'End on match'], code: 'const target = 1 + Math.floor(Math.random()*100);\n// loop: read guess, compare, count', test: 'Force target to a constant to test win/lose paths.', deploy: 'CLI or browser with an input and button.' },
    { id: 'pj-todo', level: 'Beginner', title: 'To-do / Student Manager', stack: 'JavaScript + localStorage', brief: 'CRUD for tasks or students with persistence and search.', req: ['Add, list, update, delete', 'Persist in localStorage', 'Search/filter', 'Input validation'], arch: 'UI layer + store module with list/add/update/remove.', steps: ['Model the item', 'Build store functions', 'Render list', 'Wire form and buttons', 'Persist'], code: 'const store = { items: JSON.parse(localStorage.getItem("todos")||"[]"),\n save(){ localStorage.setItem("todos", JSON.stringify(this.items)); } };', test: 'Add, reload, edit, delete and reload again.', deploy: 'Static hosting (Vercel/GitHub Pages).' },
    { id: 'pj-bank', level: 'Beginner', title: 'Simple Banking App', stack: 'OOP language', brief: 'Accounts with deposit, withdraw, transfer and transaction history.', req: ['Account class with balance', 'Overdraft protection', 'Transfer between accounts', 'Transaction log'], arch: 'Account + Bank service classes; never expose balance mutation outside methods.', steps: ['Define Account', 'Implement deposit/withdraw', 'Add transfer', 'Record history', 'Add a menu/UI'], code: 'class Account { constructor(name){ this.name=name; this.balance=0; this.log=[]; }\n deposit(x){ this.balance+=x; this.log.push(["+",x]); }\n withdraw(x){ if(x>this.balance) throw new Error("Insufficient"); this.balance-=x; } }', test: 'Over-withdrawal, transfer rollback on failure.', deploy: 'CLI demo + README with class diagram.' },
    { id: 'pj-library', level: 'Intermediate', title: 'Library Management', stack: 'SQL + backend', brief: 'Books, members, loans and returns with overdue queries.', req: ['Schema: books, members, loans', 'Issue/return transactions', 'Search availability', 'Overdue report SQL'], arch: 'Relational schema + parameterised queries + thin API/UI.', steps: ['Design ER model', 'Create tables', 'Implement issue/return', 'Write overdue query', 'Build UI'], code: 'SELECT b.title, m.name, l.due_date FROM loans l\nJOIN books b ON b.id=l.book_id JOIN members m ON m.id=l.member_id\nWHERE l.returned_at IS NULL AND l.due_date < CURRENT_DATE;', test: 'Issue same book twice; return late; verify reports.', deploy: 'Supabase/Postgres + serverless API.' },
    { id: 'pj-expense', level: 'Intermediate', title: 'Expense Tracker', stack: 'JS + charts', brief: 'Add expenses by category, monthly summary and a simple chart.', req: ['CRUD expenses', 'Category totals', 'Monthly filter', 'Chart visualisation', 'Export CSV'], arch: 'Store + selectors + chart component.', steps: ['Data model', 'CRUD UI', 'Aggregation selectors', 'Chart', 'CSV export'], code: 'const totals = expenses.reduce((m,e)=>((m[e.category]=(m[e.category]||0)+e.amount),m),{});', test: 'Empty state, edit, delete, month boundaries.', deploy: 'Static + optional Supabase sync.' }
  ];
})();
