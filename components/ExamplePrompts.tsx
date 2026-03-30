import React, { useState } from 'react';

interface ExamplePromptsProps {
  onPromptClick: (prompt: string) => void;
}

const prompts = [
  "Suggest some eco-friendly pens",
  "Create a virtual board for a tech conference",
  "What are the imprint options for the 'Biz Click' pen?",
  "I need high-end gift ideas for executives"
];

const ExamplePrompts: React.FC<ExamplePromptsProps> = ({ onPromptClick }) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!isOpen) {
    return (
        <div className="flex justify-center pb-2">
            <button onClick={() => setIsOpen(true)} className="px-3 py-1 text-xs text-slate-500 bg-white hover:bg-slate-100 border border-slate-200 rounded-full transition-colors">
                Show Suggestions
            </button>
        </div>
    );
  }

  return (
    <div className="pb-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-sm font-semibold text-slate-500 font-display">Quick Suggestions</h3>
        <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-slate-600" aria-label="Hide suggestions">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            onClick={() => onPromptClick(prompt)}
            className="p-2 text-center text-xs bg-white border border-slate-200 hover:bg-primary-50 hover:border-primary-300 rounded-md text-slate-600 hover:text-slate-800 transition-all duration-150 shadow-sm"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ExamplePrompts;
