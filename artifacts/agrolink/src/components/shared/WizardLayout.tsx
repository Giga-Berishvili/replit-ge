import { ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/design-system";

interface WizardStep {
  id: string;
  label: string;
}

interface WizardLayoutProps {
  title: string;
  subtitle?: string;
  steps: WizardStep[];
  currentStep: number;
  children: ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  onSubmit?: () => void;
  nextLabel?: string;
  submitLabel?: string;
  isLastStep?: boolean;
  isLoading?: boolean;
  canGoNext?: boolean;
}

export function WizardLayout({
  title,
  subtitle,
  steps,
  currentStep,
  children,
  onBack,
  onNext,
  onSubmit,
  nextLabel = "შემდეგი",
  submitLabel = "შენახვა",
  isLastStep = false,
  isLoading = false,
  canGoNext = true,
}: WizardLayoutProps) {
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border/50 px-4 py-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            {onBack && (
              <button
                onClick={onBack}
                className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                ნაბიჯი {currentStep + 1} / {steps.length}
              </p>
              <h1 className="text-lg font-bold truncate">{steps[currentStep].label}</h1>
            </div>
          </div>
          {/* Progress bar */}
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
            />
          </div>
          {/* Step dots */}
          <div className="flex items-center gap-1.5 mt-2">
            {steps.map((s, i) => (
              <div
                key={s.id}
                className={cn(
                  "rounded-full transition-all duration-300",
                  i < currentStep ? "h-1.5 w-4 bg-primary" :
                  i === currentStep ? "h-1.5 w-6 bg-primary" :
                  "h-1.5 w-1.5 bg-muted"
                )}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 py-8">
        <div className="max-w-2xl mx-auto">
          {title && (
            <div className="mb-8">
              <h2 className="text-2xl font-bold mb-2">{title}</h2>
              {subtitle && <p className="text-muted-foreground leading-relaxed">{subtitle}</p>}
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Footer */}
      <div className="sticky bottom-0 bg-background/95 backdrop-blur border-t border-border/50 px-4 py-4">
        <div className="max-w-2xl mx-auto flex gap-3">
          {onBack && (
            <Button
              variant="outline"
              onClick={onBack}
              disabled={isLoading}
              className="flex-none"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              უკან
            </Button>
          )}
          <div className="flex-1" />
          {isLastStep ? (
            <Button
              onClick={onSubmit}
              disabled={!canGoNext || isLoading}
              isLoading={isLoading}
              className="min-w-[140px]"
            >
              {submitLabel}
            </Button>
          ) : (
            <Button
              onClick={onNext}
              disabled={!canGoNext || isLoading}
              className="min-w-[120px]"
            >
              {nextLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
