"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { History, Play, Home, ChevronRight, Delete } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

type Screen = "home" | "drill" | "result" | "history"
type Level = 1 | 2 | 3

interface HistoryRecord {
  id: string
  date: string
  level: Level
  correct: number
  total: number
  time: number
}

interface Problem {
  num1: number
  num2: number
  operator: "+" | "-"
  answer: number
}

const LEVEL_LABELS: Record<Level, string> = {
  1: "1桁 ± 1桁",
  2: "1桁 ± 2桁",
  3: "2桁 ± 2桁",
}

const TOTAL_QUESTIONS = 10

function generateProblem(level: Level): Problem {
  let num1: number, num2: number, operator: "+" | "-"

  switch (level) {
    case 1: // 1桁 ± 1桁
      num1 = Math.floor(Math.random() * 9) + 1
      num2 = Math.floor(Math.random() * 9) + 1
      break
    case 2: // 1桁 ± 2桁（混合）
      if (Math.random() > 0.5) {
        num1 = Math.floor(Math.random() * 9) + 1
        num2 = Math.floor(Math.random() * 90) + 10
      } else {
        num1 = Math.floor(Math.random() * 90) + 10
        num2 = Math.floor(Math.random() * 9) + 1
      }
      break
    case 3: // 2桁 ± 2桁
      num1 = Math.floor(Math.random() * 90) + 10
      num2 = Math.floor(Math.random() * 90) + 10
      break
  }

  operator = Math.random() > 0.5 ? "+" : "-"

  // 引き算で負の数にならないようにする
  if (operator === "-" && num1 < num2) {
    ;[num1, num2] = [num2, num1]
  }

  const answer = operator === "+" ? num1 + num2 : num1 - num2

  return { num1, num2, operator, answer }
}

function loadHistory(): HistoryRecord[] {
  if (typeof window === "undefined") return []
  const stored = localStorage.getItem("mathDrillHistory")
  return stored ? JSON.parse(stored) : []
}

function saveHistory(record: HistoryRecord) {
  const history = loadHistory()
  history.unshift(record)
  // 最新50件のみ保持
  const trimmed = history.slice(0, 50)
  localStorage.setItem("mathDrillHistory", JSON.stringify(trimmed))
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

export function MathDrill() {
  const [screen, setScreen] = useState<Screen>("home")
  const [level, setLevel] = useState<Level>(1)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [userAnswer, setUserAnswer] = useState("")
  const [results, setResults] = useState<boolean[]>([])
  const [elapsedTime, setElapsedTime] = useState(0)
  const [history, setHistory] = useState<HistoryRecord[]>([])
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // タイマー管理
  useEffect(() => {
    if (screen === "drill" && !feedback) {
      timerRef.current = setInterval(() => {
        setElapsedTime((prev) => prev + 1)
      }, 1000)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [screen, feedback])

  useEffect(() => {
    // localStorage はマウント後にのみ参照（SSR との整合のため）
    // eslint-disable-next-line react-hooks/set-state-in-effect -- クライアント専用ストレージの初期同期
    setHistory(loadHistory())
  }, [])

  const startDrill = useCallback((selectedLevel: Level) => {
    setLevel(selectedLevel)
    setCurrentQuestion(0)
    setResults([])
    setElapsedTime(0)
    setUserAnswer("")
    setProblem(generateProblem(selectedLevel))
    setScreen("drill")
  }, [])

  const handleNumberInput = useCallback((num: string) => {
    if (feedback) return
    setUserAnswer((prev) => {
      if (prev.length >= 4) return prev
      if (prev === "0") return num
      return prev + num
    })
  }, [feedback])

  const handleDelete = useCallback(() => {
    if (feedback) return
    setUserAnswer((prev) => prev.slice(0, -1))
  }, [feedback])

  const handleSubmit = useCallback(() => {
    if (!problem || userAnswer === "" || feedback) return

    const isCorrect = parseInt(userAnswer, 10) === problem.answer
    setFeedback(isCorrect ? "correct" : "wrong")

    const newResults = [...results, isCorrect]
    setResults(newResults)

    // フィードバック表示後に次の問題へ
    setTimeout(() => {
      setFeedback(null)
      setUserAnswer("")

      if (currentQuestion + 1 >= TOTAL_QUESTIONS) {
        // ドリル終了
        if (timerRef.current) clearInterval(timerRef.current)
        const record: HistoryRecord = {
          id: Date.now().toString(),
          date: new Date().toLocaleDateString("ja-JP"),
          level,
          correct: newResults.filter(Boolean).length,
          total: TOTAL_QUESTIONS,
          time: elapsedTime,
        }
        saveHistory(record)
        setHistory(loadHistory())
        setScreen("result")
      } else {
        setCurrentQuestion((prev) => prev + 1)
        setProblem(generateProblem(level))
      }
    }, 800)
  }, [problem, userAnswer, feedback, results, currentQuestion, level, elapsedTime])

  const goHome = useCallback(() => {
    setScreen("home")
    if (timerRef.current) clearInterval(timerRef.current)
  }, [])

  const renderHome = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center min-h-screen p-4 gap-6"
    >
      <motion.h1
        className="text-4xl font-bold text-primary-foreground bg-primary px-8 py-4 rounded-2xl shadow-lg"
        animate={{ scale: [1, 1.02, 1] }}
        transition={{ repeat: Infinity, duration: 2 }}
      >
        算数ドリル
      </motion.h1>

      <p className="text-muted-foreground text-lg">レベルを選んでね！</p>

      <div className="flex flex-col gap-4 w-full max-w-xs">
        {([1, 2, 3] as Level[]).map((lvl) => (
          <motion.div key={lvl} whileTap={{ scale: 0.95 }}>
            <Button
              variant="outline"
              className="w-full h-16 text-lg font-bold bg-card hover:bg-primary hover:text-primary-foreground border-2 border-primary rounded-xl shadow-md flex items-center justify-between px-6"
              onClick={() => startDrill(lvl)}
            >
              <span className="flex items-center gap-2">
                <Play className="w-5 h-5" />
                レベル {lvl}
              </span>
              <span className="text-sm font-normal opacity-80">{LEVEL_LABELS[lvl]}</span>
            </Button>
          </motion.div>
        ))}
      </div>

      <motion.div whileTap={{ scale: 0.95 }}>
        <Button
          variant="secondary"
          className="h-14 px-8 text-lg font-bold rounded-xl shadow-md flex items-center gap-2"
          onClick={() => setScreen("history")}
        >
          <History className="w-5 h-5" />
          履歴を見る
        </Button>
      </motion.div>
    </motion.div>
  )

  const renderDrill = () => (
    <div className="flex flex-col min-h-screen">
      {/* プログレスバー */}
      <div className="h-2 bg-muted">
        <motion.div
          className="h-full bg-accent"
          initial={{ width: "0%" }}
          animate={{ width: `${(elapsedTime / 180) * 100}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>

      {/* ヘッダー */}
      <div className="flex items-center justify-between p-4 bg-card shadow-sm">
        <Button variant="ghost" size="icon" className="w-12 h-12" onClick={goHome}>
          <Home className="w-6 h-6" />
        </Button>
        <div className="flex items-center gap-4">
          <span className="text-lg font-bold text-muted-foreground">
            {currentQuestion + 1} / {TOTAL_QUESTIONS}
          </span>
          <span className="text-lg font-mono bg-muted px-3 py-1 rounded-lg">
            {formatTime(elapsedTime)}
          </span>
        </div>
      </div>

      {/* 問題エリア */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 relative">
        <AnimatePresence mode="wait">
          {feedback && (
            <motion.div
              key="feedback"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center z-10"
            >
              <motion.div
                className={`text-9xl font-bold ${
                  feedback === "correct" ? "text-success" : "text-destructive"
                }`}
                animate={{ 
                  scale: [1, 1.2, 1],
                  rotate: feedback === "correct" ? [0, 10, -10, 0] : [0, -5, 5, 0]
                }}
              >
                {feedback === "correct" ? "○" : "×"}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          key={currentQuestion}
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: feedback ? 0.2 : 1, x: 0 }}
          className="flex flex-col items-center gap-6"
        >
          {problem && (
            <Card className="p-8 bg-card shadow-xl rounded-3xl border-2 border-primary">
              <div className="text-5xl font-bold text-center tracking-wider">
                {problem.num1} {problem.operator} {problem.num2} = ?
              </div>
            </Card>
          )}

          {/* 回答表示エリア */}
          <div className="w-full max-w-xs">
            <input
              type="text"
              readOnly
              inputMode="none"
              value={userAnswer || ""}
              placeholder="こたえ"
              className="w-full h-20 text-4xl font-bold text-center bg-input border-2 border-border rounded-2xl focus:outline-none focus:border-primary"
            />
          </div>
        </motion.div>
      </div>

      {/* テンキー */}
      <div className="bg-card p-4 pb-8 shadow-[0_-4px_20px_rgba(0,0,0,0.1)]">
        <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <motion.div key={num} whileTap={{ scale: 0.9 }}>
              <Button
                variant="outline"
                className="w-full h-16 text-2xl font-bold bg-muted hover:bg-primary hover:text-primary-foreground rounded-xl border-2"
                onClick={() => handleNumberInput(num.toString())}
              >
                {num}
              </Button>
            </motion.div>
          ))}
          <motion.div whileTap={{ scale: 0.9 }}>
            <Button
              variant="outline"
              className="w-full h-16 text-2xl font-bold bg-destructive text-destructive-foreground hover:opacity-80 rounded-xl"
              onClick={handleDelete}
            >
              <Delete className="w-6 h-6" />
            </Button>
          </motion.div>
          <motion.div whileTap={{ scale: 0.9 }}>
            <Button
              variant="outline"
              className="w-full h-16 text-2xl font-bold bg-muted hover:bg-primary hover:text-primary-foreground rounded-xl border-2"
              onClick={() => handleNumberInput("0")}
            >
              0
            </Button>
          </motion.div>
          <motion.div whileTap={{ scale: 0.9 }}>
            <Button
              className="w-full h-16 text-xl font-bold bg-accent text-accent-foreground hover:opacity-80 rounded-xl"
              onClick={handleSubmit}
            >
              Enter
            </Button>
          </motion.div>
        </div>
      </div>
    </div>
  )

  const renderResult = () => {
    const correctCount = results.filter(Boolean).length
    const percentage = Math.round((correctCount / TOTAL_QUESTIONS) * 100)

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center min-h-screen p-4 gap-6"
      >
        <motion.div
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-6xl"
        >
          {percentage >= 80 ? "🎉" : percentage >= 50 ? "👍" : "💪"}
        </motion.div>

        <h2 className="text-3xl font-bold">おつかれさま！</h2>

        <Card className="p-8 bg-card shadow-xl rounded-3xl w-full max-w-xs">
          <div className="flex flex-col gap-4 text-center">
            <div>
              <p className="text-muted-foreground text-sm">レベル</p>
              <p className="text-xl font-bold">{LEVEL_LABELS[level]}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-sm">正解数</p>
              <p className="text-4xl font-bold text-success">
                {correctCount} / {TOTAL_QUESTIONS}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-sm">タイム</p>
              <p className="text-2xl font-mono font-bold">{formatTime(elapsedTime)}</p>
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-3 w-full max-w-xs">
          <motion.div whileTap={{ scale: 0.95 }}>
            <Button
              className="w-full h-14 text-lg font-bold bg-primary text-primary-foreground rounded-xl"
              onClick={() => startDrill(level)}
            >
              もう一度チャレンジ
            </Button>
          </motion.div>
          <motion.div whileTap={{ scale: 0.95 }}>
            <Button
              variant="outline"
              className="w-full h-14 text-lg font-bold rounded-xl border-2"
              onClick={goHome}
            >
              <Home className="w-5 h-5 mr-2" />
              ホームに戻る
            </Button>
          </motion.div>
        </div>
      </motion.div>
    )
  }

  const renderHistory = () => (
    <motion.div
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex flex-col min-h-screen"
    >
      <div className="flex items-center p-4 bg-card shadow-sm gap-4">
        <Button variant="ghost" size="icon" className="w-12 h-12" onClick={goHome}>
          <Home className="w-6 h-6" />
        </Button>
        <h2 className="text-2xl font-bold">学習履歴</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4">
            <History className="w-16 h-16 opacity-50" />
            <p className="text-lg">まだ履歴がないよ</p>
            <Button onClick={goHome} className="mt-4">
              練習をはじめる
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {history.map((record) => (
              <Card
                key={record.id}
                className="p-4 bg-card shadow-md rounded-xl flex items-center justify-between"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">{record.date}</span>
                  <span className="font-bold">{LEVEL_LABELS[record.level]}</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-lg font-bold text-success">
                      {record.correct}/{record.total}
                    </p>
                    <p className="text-sm font-mono text-muted-foreground">
                      {formatTime(record.time)}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )

  return (
    <div className="min-h-screen bg-background">
      <AnimatePresence mode="wait">
        {screen === "home" && <motion.div key="home">{renderHome()}</motion.div>}
        {screen === "drill" && <motion.div key="drill">{renderDrill()}</motion.div>}
        {screen === "result" && <motion.div key="result">{renderResult()}</motion.div>}
        {screen === "history" && <motion.div key="history">{renderHistory()}</motion.div>}
      </AnimatePresence>
    </div>
  )
}
