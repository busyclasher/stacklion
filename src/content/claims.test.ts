/**
 * Independent verification of non-trace technical claims made in explanations
 * (question-grading-stress skill). Each check runs real Python and asserts the number the
 * explanation relies on. Theory-only claims (Dijkstra bound, α(n), sort lower bound) are
 * listed in docs/qa/question-audit.md as reviewed by hand, not executed.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const hasPython = spawnSync('python3', ['--version']).status === 0;
const py = (src: string) => execFileSync('python3', ['-I', '-c', src], { encoding: 'utf8' }).trim();

describe.skipIf(!hasPython)('claims behind question explanations', () => {
  it('h-pt-coin-greedy: coins [1,3,4], amount 6 → greedy 3 coins, optimum 2', () => {
    expect(
      py(`
coins=[1,3,4]; a=6; g=0; r=a
for c in sorted(coins, reverse=True):
    while r>=c: r-=c; g+=1
dp=[0]+[99]*a
for x in range(1,a+1):
    dp[x]=min(dp[x-c]+1 for c in coins if c<=x)
print(g, dp[a])`),
    ).toBe('3 2');
  });

  it('m-bh-lower-bound-loop: a=[1], target=5 never terminates (capped), and mid < hi always', () => {
    expect(
      py(`
def lb(a,t,cap=10000):
    lo,hi=0,len(a); n=0
    while lo<hi:
        n+=1
        if n>cap: return 'LOOP'
        mid=(lo+hi)//2
        assert mid < len(a)
        if a[mid]<t: lo=mid
        else: hi=mid
    return lo
print(lb([1],5), lb([1,2,3],0))`),
    ).toBe('LOOP 0');
  });

  it('h-ec-recursion-depth: default CPython limit is 1000 and a 100k chain DFS raises RecursionError', () => {
    expect(
      py(`
import sys
def dfs(i, n):
    if i == n: return
    dfs(i+1, n)
try:
    dfs(0, 100000); r='ok'
except RecursionError: r='RecursionError'
print(sys.getrecursionlimit(), r)`),
    ).toBe('1000 RecursionError');
  });

  it('m-cx-amortized-append: total copies with doubling stay below 2n', () => {
    expect(
      py(`
cap=1; size=0; copies=0; n=1_000_000
for _ in range(n):
    if size==cap: copies+=size; cap*=2
    size+=1
print(copies < 2*n)`),
    ).toBe('True');
  });

  it('m-cx-build-heap: bottom-up heapify does at most ~2n swaps (linear), across sizes', () => {
    expect(
      py(`
import random
def heapify(a):
    n=len(a); sw=0
    for i in range(n//2-1,-1,-1):
        j=i
        while True:
            l=2*j+1; r=l+1; m=j
            if l<n and a[l]<a[m]: m=l
            if r<n and a[r]<a[m]: m=r
            if m==j: break
            a[j],a[m]=a[m],a[j]; sw+=1; j=m
    return sw
random.seed(1)
print(all(heapify(sorted(range(n), reverse=True)) <= 2*n for n in (10, 1000, 100000)))`),
    ).toBe('True');
  });

  it('h-ec-quickselect-sorted: first-element pivot on sorted input, k=n → comparisons = n(n-1)/2', () => {
    expect(
      py(`
def qs(a,k):
    c=0
    while True:
        p=a[0]; rest=a[1:]; c+=len(rest)
        left=[x for x in rest if x<p]; right=[x for x in rest if x>=p]
        if k<=len(left): a=left
        elif k==len(left)+1: return c
        else: k-=len(left)+1; a=right
n=500
print(qs(list(range(n)), n) == n*(n-1)//2)`),
    ).toBe('True');
  });

  it('h-cx-bitmask-subsets: inner loop runs exactly n·2^n times', () => {
    expect(
      py(`
for n in range(0, 12):
    c=0
    for mask in range(1<<n):
        for i in range(n):
            c+=1
    assert c == n*(2**n)
print('ok')`),
    ).toBe('ok');
  });

  it('m-cx-memo-fib: memoised fib computes each n once (n+1 distinct calls)', () => {
    expect(
      py(`
from functools import cache
calls=0
@cache
def fib(n):
    global calls; calls+=1
    return n if n<2 else fib(n-1)+fib(n-2)
fib(300)
print(calls)`),
    ).toBe('301');
  });
});
